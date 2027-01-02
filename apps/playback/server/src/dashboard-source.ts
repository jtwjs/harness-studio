import { access } from "node:fs/promises";
import { join } from "node:path";
import type { Config } from "./config.ts";
import type { DashboardResponse } from "./contract.ts";
import {
  agentsOf,
  pathsOf,
  type SessionFile,
  stampSessions,
  titlesOf,
} from "./day-routes.ts";
import type { FoundProject, FoundProjects } from "./found-projects.ts";
import type { Logs } from "./logs.ts";
import {
  buildProjectActions,
  countWorks,
  type ProjectCalls,
  slotStartsOf,
  sumActions,
} from "./model/dashboard-actions.ts";
import {
  buildVerdicts,
  isUnreadIn,
  type ProjectJudgments,
} from "./model/dashboard-verdicts.ts";
import { dayKey } from "./model/hook-rows.ts";
import {
  gatherOwnCalls,
  lastMsOf,
  periodRangeOf,
} from "./model/range-records.ts";
import { isIn, type Range } from "./model/range.ts";
import type { WorkRecords } from "./model/works.ts";
import type { Period } from "./rule-records.ts";
import { readBaseBranches } from "./sources/base-branch.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import type { HookLine } from "./sources/hook-log.ts";
import { readRuleFiles } from "./sources/rule-files.ts";
import type { SessionIndex } from "./sources/session-index.ts";
import { sessionOfFile } from "./sources/session-log.ts";

type Settings = { config: Config; index: SessionIndex };
type PlacedCalls = Pick<WorkRecords, "calls" | "trackOfCall">;
type CountedProject = Omit<ProjectCalls, "key" | "works"> & {
  /** 고른 기간 밖의 행동도 있다. */
  placed: PlacedCalls;
};
type CountedCalls = {
  /** 본 클론의 경로에서 간다. */
  callsOf: Map<string, CountedProject>;
  firstMs: number | null;
};

const isoOf = (ms: number) => new Date(ms).toISOString();

const addedIn = ({ projects, addedClones }: FoundProjects): FoundProject[] => {
  const projectOf = new Map(projects.map((each) => [each.clone, each]));

  return addedClones.flatMap((clone) => projectOf.get(clone) ?? []);
};

const hasHarness = (clone: string) =>
  access(join(clone, ".claude", "harness.json")).then(
    () => true,
    () => false,
  );

const readClones = (config: Config, added: FoundProject[]) =>
  mapInBatches(added, async (project) => {
    const [titles, baseBranches, ruleFiles, isHarnessed] = await Promise.all([
      titlesOf(config, project.clone),
      readBaseBranches(project.clone),
      readRuleFiles(project.clone),
      hasHarness(project.clone),
    ]);

    return {
      ...project,
      titles,
      baseBranches,
      rules: ruleFiles?.rules.map(({ id }) => id) ?? [],
      hasHarness: isHarnessed,
    };
  });

/** 가장 늦게 고친 세션은 기간 밖이어도 맞춘다. 마지막 행동의 때가 거기 있다. */
const filesToMatch = (files: SessionFile[], { fromMs }: Range): string[] =>
  files
    .filter(({ changedMs }, order) => order === 0 || changedMs >= fromMs)
    .flatMap(pathsOf);

/** 원문은 읽지 않는다. 색인에 든 것만 본다. */
const placeCalls = async (
  index: SessionIndex,
  files: SessionFile[],
  hookLines: HookLine[],
): Promise<PlacedCalls> => {
  const found = await mapInBatches(files, agentsOf);
  const agents = found.flat();
  const paths = agents.map(({ path }) => path);
  const callsOf = Map.groupBy(index.callPlacesOf(paths), ({ file }) => file);
  const lastEventsOf = Map.groupBy(
    index.lastEventsOf(paths),
    ({ file }) => file,
  );

  return gatherOwnCalls(
    agents.map((agent) => ({
      ...agent,
      lastMs: lastMsOf(lastEventsOf.get(agent.path) ?? []),
    })),
    ({ path, session, delegated }) =>
      (callsOf.get(path) ?? []).map(({ call, branch, atMs }) => ({
        call,
        session,
        branch,
        delegated,
        atMs,
      })),
    hookLines,
  );
};

/** 세션 파일을 맞춘 뒤 색인에 묻는다. */
const countCalls = async (
  index: SessionIndex,
  { sessionFiles, hookLog }: Logs,
  added: FoundProject[],
  range: Range,
): Promise<CountedCalls> => {
  const files = await stampSessions(sessionFiles);
  const filesByClone = added.map((project) => {
    const own = files.filter(({ session }) =>
      project.sessionFiles.has(session),
    );

    return {
      clone: project.clone,
      files: own,
      matched: filesToMatch(own, range),
    };
  });
  await index.refresh(filesByClone.flatMap(({ matched }) => matched));

  const paths = files.flatMap(pathsOf);
  const cloneOfFile = new Map(
    filesByClone.flatMap((own) =>
      own.files.flatMap(pathsOf).map((path) => [path, own.clone] as const),
    ),
  );
  const byClone = <Line extends { file: string }>(lines: Line[]) =>
    Map.groupBy(lines, ({ file }) => cloneOfFile.get(file));
  const counts = byClone(index.callCountsOf(paths, range));
  const lastCalls = byClone(index.lastCallsOf(paths));

  const counted = await mapInBatches(
    filesByClone,
    async ({
      clone,
      files: own,
      matched,
    }): Promise<[string, CountedProject]> => {
      const unread = matched.filter((path) => index.factsOf(path) === null);
      const lastTimes = (lastCalls.get(clone) ?? []).map(({ atMs }) => atMs);

      return [
        clone,
        {
          counts: (counts.get(clone) ?? []).map((count) => ({
            ...count,
            session: sessionOfFile(count.file),
          })),
          placed: await placeCalls(index, own, hookLog.lines),
          lastMs: lastTimes.length === 0 ? null : Math.max(...lastTimes),
          missing:
            unread.length === 0
              ? null
              : { none: "unreadable", files: unread.length },
        },
      ];
    },
  );

  return {
    callsOf: new Map(counted),
    firstMs: index.firstCallMs(paths),
  };
};

const NOT_COUNTED = {
  counts: [],
  works: null,
  lastMs: null,
  missing: { none: "counting" },
} satisfies Omit<ProjectCalls, "key">;

const withWorks = (
  counted: CountedProject | undefined,
  names: Pick<WorkRecords, "titles" | "baseBranches">,
  range: Range,
): Omit<ProjectCalls, "key"> => {
  if (counted === undefined) return NOT_COUNTED;
  const { placed, ...calls } = counted;

  return { ...calls, works: countWorks({ ...placed, ...names }, range) };
};

const readVerdicts = (
  { ruleLog }: Logs,
  clones: Awaited<ReturnType<typeof readClones>>,
  range: Range,
) => {
  const bySession = Map.groupBy(
    ruleLog.judgments.filter((judgment) => isIn(range, judgment)),
    ({ session }) => session,
  );

  return buildVerdicts(
    clones.map(
      ({ row, sessionFiles, rules, hasHarness }): ProjectJudgments => ({
        key: row.key,
        judgments: [...sessionFiles.keys()].flatMap(
          (session) => bySession.get(session) ?? [],
        ),
        rules,
        hasHarness,
      }),
    ),
    isUnreadIn(ruleLog.unreadable, range),
  );
};

/** 늦은 것부터이고 때를 모르는 것은 끝이다. 같으면 받은 차례다. */
const latestFirst = <Item extends { lastMs: number | null }>(items: Item[]) =>
  items.toSorted((a, b) => (b.lastMs ?? 0) - (a.lastMs ?? 0));

export const createDashboardReader = ({ config, index }: Settings) => ({
  /** 색인을 만드는 동안에는 행동을 세지 않고 바로 답한다. */
  readDashboard: async (
    logs: Logs,
    { days, lastDay }: Period,
  ): Promise<Omit<DashboardResponse, "measured">> => {
    const range = periodRangeOf(lastDay, days);
    const added = addedIn(logs.found);
    const isCounting = index.state().state === "building";
    const [clones, counted] = await Promise.all([
      readClones(config, added),
      isCounting ? null : countCalls(index, logs, added, range),
    ]);
    const verdicts = readVerdicts(logs, clones, range);
    const projects = latestFirst(
      clones.map(({ clone, row, titles, baseBranches }) => ({
        ...withWorks(
          counted?.callsOf.get(clone),
          { titles, baseBranches },
          range,
        ),
        key: row.key,
        row,
      })),
    ).map(({ row, ...calls }) => ({
      key: row.key,
      name: row.name,
      colorIndex: row.colorIndex,
      ...buildProjectActions(calls, { days, lastDay }),
      verdicts: verdicts.projects.get(row.key) ?? { none: "no-record" },
    }));
    const slotsPerBar = days === 7 ? 24 : 1;
    const firstMs = counted?.firstMs ?? null;
    const { judgedMs } = logs.started;

    return {
      days,
      firstDay: dayKey(new Date(range.fromMs)),
      lastDay,
      firstActionAt: firstMs === null ? null : isoOf(firstMs),
      firstVerdictAt: judgedMs === null ? null : isoOf(judgedMs),
      slotStarts: slotStartsOf(lastDay, days).map(isoOf),
      slotsPerBar,
      projects,
      totals: { ...sumActions(projects, slotsPerBar), ...verdicts.totals },
    };
  },
});
