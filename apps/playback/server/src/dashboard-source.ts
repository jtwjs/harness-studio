import { access } from "node:fs/promises";
import { join } from "node:path";
import type { DashboardResponse } from "./contract.ts";
import { pathsOf, type SessionFile, stampSessions } from "./day-routes.ts";
import type { FoundProject, FoundProjects } from "./found-projects.ts";
import type { Logs } from "./logs.ts";
import {
  buildProjectActions,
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
import { periodRangeOf } from "./model/range-records.ts";
import { isIn, type Range } from "./model/range.ts";
import type { Period } from "./rule-records.ts";
import { readBaseBranches } from "./sources/base-branch.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import { readRuleFiles } from "./sources/rule-files.ts";
import type { SessionIndex } from "./sources/session-index.ts";
import { sessionOfFile } from "./sources/session-log.ts";

type Settings = { index: SessionIndex };
type CountedCalls = {
  /** 본 클론의 경로에서 간다. */
  callsOf: Map<string, Omit<ProjectCalls, "key" | "baseBranches">>;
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

const readClones = (added: FoundProject[]) =>
  mapInBatches(added, async (project) => {
    const [baseBranches, ruleFiles, isHarnessed] = await Promise.all([
      readBaseBranches(project.clone),
      readRuleFiles(project.clone),
      hasHarness(project.clone),
    ]);

    return {
      ...project,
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

/** 세션 파일을 맞춘 뒤 모든 프로젝트를 색인에 한 번만 묻는다. */
const countCalls = async (
  index: SessionIndex,
  { sessionFiles }: Logs,
  added: FoundProject[],
  range: Range,
): Promise<CountedCalls> => {
  const files = await stampSessions(sessionFiles);
  const filesByClone = added.map((project) => ({
    clone: project.clone,
    files: files.filter(({ session }) => project.sessionFiles.has(session)),
  }));
  const matchedByClone = new Map(
    filesByClone.map((own) => [own.clone, filesToMatch(own.files, range)]),
  );
  await index.refresh([...matchedByClone.values()].flat());

  const paths = files.flatMap(pathsOf);
  const cloneOfFile = new Map(
    filesByClone.flatMap((own) =>
      own.files.flatMap(pathsOf).map((path) => [path, own.clone] as const),
    ),
  );
  const byClone = <Line extends { file: string }>(lines: Line[]) =>
    Map.groupBy(lines, ({ file }) => cloneOfFile.get(file));
  const counts = byClone(index.callCountsOf(paths, range));
  const branches = byClone(index.branchesOf(paths));
  const lastCalls = byClone(index.lastCallsOf(paths));

  return {
    callsOf: new Map(
      [...matchedByClone].map(([clone, matched]) => {
        const unread = matched.filter((path) => index.factsOf(path) === null);
        const lastTimes = (lastCalls.get(clone) ?? []).map(({ atMs }) => atMs);

        return [
          clone,
          {
            counts: (counts.get(clone) ?? []).map((count) => ({
              ...count,
              session: sessionOfFile(count.file),
            })),
            branches: (branches.get(clone) ?? []).map(({ branch }) => branch),
            lastMs: lastTimes.length === 0 ? null : Math.max(...lastTimes),
            missing:
              unread.length === 0
                ? null
                : { none: "unreadable", files: unread.length },
          },
        ];
      }),
    ),
    firstMs: index.firstCallMs(paths),
  };
};

const NOT_COUNTED = {
  counts: [],
  branches: [],
  lastMs: null,
  missing: { none: "counting" },
} satisfies Omit<ProjectCalls, "key" | "baseBranches">;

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

export const createDashboardReader = ({ index }: Settings) => ({
  /** 색인을 만드는 동안에는 행동을 세지 않고 바로 답한다. */
  readDashboard: async (
    logs: Logs,
    { days, lastDay }: Period,
  ): Promise<Omit<DashboardResponse, "measured">> => {
    const range = periodRangeOf(lastDay, days);
    const added = addedIn(logs.found);
    const isCounting = index.state().state === "building";
    const [clones, counted] = await Promise.all([
      readClones(added),
      isCounting ? null : countCalls(index, logs, added, range),
    ]);
    const verdicts = readVerdicts(logs, clones, range);
    const projects = latestFirst(
      clones.map(({ clone, row, baseBranches }) => ({
        ...(counted?.callsOf.get(clone) ?? NOT_COUNTED),
        key: row.key,
        row,
        baseBranches,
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
