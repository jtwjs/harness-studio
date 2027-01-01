import { basename } from "node:path";
import { readBlockedResults } from "./blocked-results.ts";
import { type Config, foldersInside } from "./config.ts";
import type {
  ApiErrorKey,
  PeriodDays,
  RuleDetailResponse,
  RulesResponse,
  Scene,
} from "./contract.ts";
import type { createDayReader, PlacedRanges } from "./day-routes.ts";
import type { Logs } from "./logs.ts";
import { gatherBlocks, type HookBlockRecord } from "./model/blocks.ts";
import { gatherHookDrift, type HookDrift } from "./model/hook-drift.ts";
import {
  buildRowsOfBlocks,
  dayKey,
  detailByProject,
  type ProjectOf,
  type ReadResults,
} from "./model/hook-rows.ts";
import { createCallReader, periodRangeOf } from "./model/range-records.ts";
import { isIn, type Range } from "./model/range.ts";
import {
  firstBlockMsOf,
  firstMsOf,
  NO_RECORD,
  orderRows,
  type RepoOf,
  type SessionFacts,
  splitTests,
} from "./model/rows.ts";
import { buildRuleDetail } from "./model/rule-detail.ts";
import { gatherRuleDrift } from "./model/rule-drift.ts";
import { buildRuleRows, countViolations } from "./model/rule-rows.ts";
import { buildScenes, countNexts, patternCounts } from "./model/scenes.ts";
import { trackOf } from "./model/works.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import {
  findRepoRoot,
  readRuleFiles,
  type RepoRules,
} from "./sources/rule-files.ts";
import { findStartFolder, type SessionIndex } from "./sources/session-index.ts";
import { findSubagentFiles, sessionOfFile } from "./sources/session-log.ts";

/** `lastDay`는 `isDay`를 지난 글자다. */
export type Period = { days: PeriodDays; lastDay: string };
/** `null`이면 고르지 않은 것이다. */
export type RuleScope = { project: string | null; period: Period | null };
/** `lastDay`가 `null`이면 마지막 날을 서버가 고른다. */
export type ListScope = {
  project: string | null;
  period: Period | { days: PeriodDays; lastDay: null } | null;
};

type Settings = {
  config: Pick<Config, "tempRoots">;
  home: string;
  now: () => Date;
  index: SessionIndex;
  days: Pick<
    ReturnType<typeof createDayReader>,
    "findProjects" | "readLastDays" | "readRangesWith"
  >;
};
type Records = Awaited<ReturnType<typeof readRecords>>;
type Blocks = { results: ReadResults; blocks: HookBlockRecord[] };
type Detail = Omit<RuleDetailResponse, "measured">;
type ScopeError = Extract<ApiErrorKey, "not-found" | "unreadable">;
type FoundDetail = Detail | ScopeError;

type Session = {
  id: string;
  startFolder: string | null;
  test: boolean;
};

const EVERY_TIME: Range = { fromMs: -Infinity, toMs: Infinity };

export const rangeOfPeriod = (period: Period | null): Range =>
  period === null ? EVERY_TIME : periodRangeOf(period.lastDay, period.days);

type Placed = {
  /** 세션 기록을 읽지 못해 가를 수 없으면 `null`이다. */
  projectOf: ProjectOf | null;
  /** 고른 프로젝트마다 하나다. */
  drifts: { project: string; drifts: HookDrift[] }[];
};

type RuleSources = Omit<
  Parameters<typeof buildRuleRows>[0],
  "loads" | "sessions"
>;

const UNPLACED: Placed = { projectOf: null, drifts: [] };

/** 색인을 다 만들었으면 모든 세션을, 만드는 중이면 거절된 세션만 지금 파일에 맞추고, 맞춘 파일을 낸다. */
const refreshBlocks = async (
  { ruleLog, sessionFiles }: Logs,
  index: SessionIndex,
): Promise<ReadonlySet<string>> => {
  const denied = new Set(ruleLog.denies.map(({ session }) => session));
  const isReady = index.state().state === "ready";
  const files = await mapInBatches(
    [...sessionFiles].filter(([id]) => isReady || denied.has(id)),
    async ([, file]) => [file, ...(await findSubagentFiles(file))],
  );
  const matched = new Set(files.flat());
  await index.refresh([...matched]);

  return matched;
};

const readBlocks = (logs: Logs, index: SessionIndex): Blocks => {
  const { ruleLog, hookLog, sessionFiles } = logs;
  const link = (results: ReadResults): Blocks => ({
    results,
    blocks: gatherBlocks({
      denies: ruleLog.denies,
      hookLines: hookLog.lines,
      results: "none" in results ? [] : results,
    }),
  });
  if (sessionFiles.size === 0) return link({ none: "no-record" });
  if (index.state().state === "building") return link({ none: "counting" });

  return link(readBlockedResults(logs, index));
};

const sessionsIn = (lines: { session: string | null }[]) =>
  new Set(lines.flatMap(({ session }) => session ?? []));

const sessionsInLogs = ({ ruleLog, hookLog }: Logs) =>
  sessionsIn([
    ...ruleLog.denies,
    ...ruleLog.judgments,
    ...ruleLog.loads,
    ...hookLog.lines,
  ]);

const readSessions = async (
  files: [string, string][],
  { config: { tempRoots }, index }: Settings,
): Promise<Session[]> => {
  const started = await mapInBatches(files, async ([id, file]) => ({
    id,
    startFolder: await findStartFolder(index, file),
  }));
  const testFolders = foldersInside(
    started.flatMap(({ startFolder }) => startFolder ?? []),
    tempRoots,
  );

  return started.map(({ id, startFolder }) => ({
    id,
    startFolder,
    test: startFolder !== null && testFolders.has(startFolder),
  }));
};

const readFacts = (
  sessions: Session[],
  blocks: HookBlockRecord[],
  index: SessionIndex,
): SessionFacts => {
  const messages = Map.groupBy(
    index.messagesOf([...new Set(blocks.flatMap(({ call }) => call ?? []))]),
    ({ file }) => sessionOfFile(file),
  );

  return new Map(
    sessions
      .filter(({ startFolder }) => startFolder !== null)
      .map(({ id, test }) => [
        id,
        {
          test,
          messageOf: new Map(
            (messages.get(id) ?? []).map(({ call, message }) => [
              call,
              message,
            ]),
          ),
        },
      ]),
  );
};

const readRepos = async (sessions: Session[], home: string) => {
  const startFolders = new Set(
    sessions.flatMap(({ startFolder, test }) =>
      startFolder === null || test ? [] : startFolder,
    ),
  );
  const found = await mapInBatches([...startFolders], async (startFolder) => ({
    startFolder,
    root: await findRepoRoot(startFolder, home),
  }));
  const roots = [...new Set(found.flatMap(({ root }) => root ?? []))];
  const read = await mapInBatches(roots, async (root) => ({
    root,
    rules: await readRuleFiles(root),
  }));

  return {
    rootOf: new Map(found.map(({ startFolder, root }) => [startFolder, root])),
    rules: read.flatMap(({ rules }): RepoRules[] => (rules ? [rules] : [])),
  };
};

const readRecords = async (
  settings: Settings,
  logs: Logs,
  { results, blocks }: Blocks,
) => {
  const inLogs = sessionsInLogs(logs);
  const named = inLogs.union(sessionsIn(blocks));
  const sessions = await readSessions(
    [...logs.sessionFiles].filter(([id]) => named.has(id)),
    settings,
  );
  for (const { kind, lines } of logs.ruleLog.unreadKinds) {
    console.log(`읽지 않는 종류: ${kind} ${lines}줄`);
  }

  return {
    ...logs,
    results,
    blocks,
    sessions,
    facts: readFacts(sessions, blocks, settings.index),
    repos: await readRepos(
      sessions.filter(({ id }) => inLogs.has(id)),
      settings.home,
    ),
  };
};

const createRepoOf = ({ sessions, repos }: Records): RepoOf => {
  const repoBySession = new Map(
    sessions.flatMap(({ id, startFolder }) => {
      const root = startFolder === null ? null : repos.rootOf.get(startFolder);

      return root ? [[id, basename(root)] as const] : [];
    }),
  );

  return ({ session, repo }) =>
    (session === null ? undefined : repoBySession.get(session)) ?? repo;
};

const buildHooks = (
  { ruleLog, hookLog, results, blocks, facts }: Records,
  { projectOf, drifts }: Placed,
  scope: { project: string | null; range: Range },
) =>
  buildRowsOfBlocks({
    blocks,
    hookLines: hookLog.lines,
    results,
    sessions: facts,
    firstBlockMs: firstBlockMsOf(ruleLog.denies, hookLog.lines),
    projectOf,
    scope,
    drifts: drifts.flatMap(({ drifts: own }) => own),
  });

const buildRules = ({ ruleLog, facts }: Records, sources: RuleSources) =>
  buildRuleRows({ ...sources, loads: ruleLog.loads, sessions: facts });

/** 프로젝트를 가르지 않는다. */
const unplacedRules = (records: Records, range: Range): RuleSources => {
  const { judgments } = records.ruleLog;

  return {
    judgments,
    repoRules: records.repos.rules,
    repoOf: createRepoOf(records),
    range,
    drifts: NO_RECORD,
    firstJudgedMs: firstMsOf(judgments),
  };
};

/** 본 클론에 규칙 폴더가 없으면 그 프로젝트의 작업 폴더 가운데 경로의 차례로 첫째 것을 쓴다. */
const readProjectRules = async (
  { project, clone }: PlacedRanges["ranges"][number],
  projectOf: ProjectOf,
  { sessions, repos }: Records,
): Promise<RepoRules[]> => {
  const inClone = await readRuleFiles(clone);
  if (inClone !== null) return [{ ...inClone, repo: project }];

  const ownRoots = new Set(
    sessions
      .filter(({ id }) => projectOf(id) === project)
      .map(({ startFolder }) => repos.rootOf.get(startFolder ?? "")),
  );

  return repos.rules
    .filter(({ root }) => ownRoots.has(root))
    .sort((a, b) => (a.root < b.root ? -1 : 1))
    .slice(0, 1)
    .map((rules) => ({ ...rules, repo: project }));
};

const placeRules = async (
  { projectOf, ranges }: PlacedRanges,
  records: Records,
  { project, range }: { project: string | null; range: Range },
): Promise<{ sources: RuleSources; noProjectViolations: number }> => {
  const all = records.ruleLog.judgments;
  const { real, test } = splitTests(all, records.facts);
  const placed = ranges.flatMap(({ judgments }) => judgments);
  const isPlaced = new Set(placed);
  const repoRules = await mapInBatches(ranges, (own) =>
    readProjectRules(own, projectOf, records),
  );

  return {
    sources: {
      judgments: project === null ? [...placed, ...test] : placed,
      repoRules: repoRules.flat(),
      repoOf: ({ session, repo }) => projectOf(session) ?? repo,
      range,
      drifts: ranges.flatMap(({ read }) => gatherRuleDrift(read)),
      firstJudgedMs: firstMsOf(project === null ? all : placed),
    },
    noProjectViolations:
      project === null
        ? countViolations(
            real.filter((line) => !isPlaced.has(line)),
            range,
          )
        : 0,
  };
};

const placedOf = ({ projectOf, ranges }: PlacedRanges): Placed => ({
  projectOf,
  drifts: ranges.map(({ project, read }) => ({
    project,
    drifts: gatherHookDrift(read),
  })),
});

/** 기준 브랜치의 세션은 작업이 아니라 뺀다. */
const ownWorksOf = ({ works }: PlacedRanges["ranges"][number]["read"]) =>
  works
    .filter(({ kind }) => kind === "work")
    .map((work) => ({ ...work, track: trackOf(work) }));

const callsOf = ({ ranges }: PlacedRanges) =>
  ranges.map(({ project, read }) => ({
    project,
    read: {
      calls: read.calls,
      actions: read.actions,
      works: ownWorksOf(read),
    },
  }));

const judgedPlacesOf = (ranges: PlacedRanges["ranges"]) =>
  new Map(
    ranges.flatMap(({ project, read }) => {
      const workOfKey = new Map(
        ownWorksOf(read).map(({ key, name, track }) => [
          key,
          { key, name, track },
        ]),
      );

      return read.judged.map(
        ({ judgment, work, branch }) =>
          [
            judgment,
            {
              project,
              work: workOfKey.get(work ?? "") ?? null,
              branch: branch === null ? null : branch.name,
            },
          ] as const,
      );
    }),
  );

const isoOf = (ms: number | null) =>
  ms === null ? null : new Date(ms).toISOString();

const NOT_FOR_HOOKS = {
  verdicts: null,
  ruleProjects: null,
  leftOutOfDrift: null,
  pairs: [],
  fixedAt: "unknown",
} satisfies Partial<RuleDetailResponse>;

export const createRuleReader = (settings: Settings) => {
  const { now, index, days } = settings;

  const gatherSources = async (logs: Logs) => {
    const matched = await refreshBlocks(logs, index);
    const found = readBlocks(logs, index);

    return { matched, found, projects: await days.findProjects(logs) };
  };
  type Sources = Awaited<ReturnType<typeof gatherSources>>;

  const settlePeriod = async (
    { projects }: Sources,
    { project, period }: ListScope,
  ): Promise<Period | null> => {
    if (period === null) return null;
    const { days: length, lastDay } = period;
    if (lastDay !== null) return { days: length, lastDay };

    const rows = await days.readLastDays(
      (projects ?? []).filter(
        ({ row }) => project === null || row.key === project,
      ),
    );
    const latest = rows
      .flatMap((row) => row.lastDay ?? [])
      .toSorted()
      .at(-1);

    return { days: length, lastDay: latest ?? dayKey(now()) };
  };

  /** 세션 기록의 폴더를 읽지 못해도, 프로젝트를 고르지 않았으면 훅의 줄은 낸다. */
  const linkHooks = async (
    logs: Logs,
    { matched, found, projects }: Sources,
    { project, period }: RuleScope,
  ) => {
    if (projects === null && project !== null) return "unreadable";
    const range = rangeOfPeriod(period);

    const ranges =
      projects === null
        ? null
        : await days.readRangesWith(logs, {
            projects,
            project,
            range,
            blocks: found.blocks,
            matched,
          });
    if (ranges === "not-found") return ranges;

    const placed = ranges === null ? UNPLACED : placedOf(ranges);
    const records = await readRecords(settings, logs, found);

    return {
      records,
      placed,
      ranges,
      range,
      callOf: createCallReader(ranges === null ? [] : callsOf(ranges), now()),
      hooks: buildHooks(records, placed, { project, range }),
    };
  };
  type Hooks = Exclude<Awaited<ReturnType<typeof linkHooks>>, string>;

  const readHooks = async (logs: Logs, scope: RuleScope) =>
    linkHooks(logs, await gatherSources(logs), scope);

  const readPlacedRules = async (
    { records, ranges, range }: Hooks,
    { project }: RuleScope,
  ) => {
    const { sources, noProjectViolations } =
      ranges === null
        ? { sources: unplacedRules(records, range), noProjectViolations: 0 }
        : await placeRules(ranges, records, { project, range });

    return {
      sources,
      noProjectViolations,
      rules: buildRules(records, sources),
    };
  };

  const countNextsOf = (
    { records: { blocks, facts }, callOf }: Hooks,
    counted: HookBlockRecord[],
  ) => countNexts({ counted, blocks, followUpOf: callOf, facts });

  /** 행동을 찾지 못한 장면도 세션으로 프로젝트를 안다. */
  const scenesOf = (
    { records, callOf, placed: { projectOf } }: Hooks,
    counted: HookBlockRecord[],
  ): Scene[] => {
    const { blocks, facts } = records;
    const repoOf = createRepoOf(records);

    return buildScenes({ counted, blocks, facts, callOf }).map((scene) => {
      const { session, repo } = scene;
      const project = scene.project ?? projectOf?.(session) ?? null;

      return {
        ...scene,
        project,
        repo: repoOf({ session, repo: repo || (project ?? "") }),
      };
    });
  };

  /** 줄과 그 줄에 센 막힘이다. */
  const findRow = (
    { hooks }: Hooks,
    kind: HookBlockRecord["kind"],
    name: string,
  ) => {
    const isOwn = (line: { kind: string }, id: string) =>
      line.kind === kind && id === name;
    const row = hooks.rows.find((line) => isOwn(line, line.id));

    return row === undefined
      ? null
      : {
          row,
          counted: hooks.counted.filter((line) => isOwn(line, line.hook)),
        };
  };

  return {
    readRules: async (
      logs: Logs,
      asked: ListScope,
    ): Promise<Omit<RulesResponse, "measured"> | ScopeError> => {
      const gathered = await gatherSources(logs);
      const scope: RuleScope = {
        project: asked.project,
        period: await settlePeriod(gathered, asked),
      };
      const found = await linkHooks(logs, gathered, scope);
      if (typeof found === "string") return found;
      const { records, hooks } = found;
      const { ruleLog, hookLog } = records;
      const { sources, noProjectViolations, rules } = await readPlacedRules(
        found,
        scope,
      );

      return {
        project: scope.project,
        days: scope.period?.days ?? null,
        lastDay: scope.period?.lastDay ?? null,
        recordedFrom: {
          blocks: isoOf(firstBlockMsOf(ruleLog.denies, hookLog.lines)),
          violations: isoOf(sources.firstJudgedMs),
        },
        nextCounts: countNextsOf(found, hooks.counted),
        noProjectBlocks: hooks.noProjectBlocks,
        noProjectViolations,
        offListHooks: hooks.offListHooks,
        rows: orderRows([...hooks.rows, ...rules.rows]),
        judgments: rules.totals,
      };
    },
    readRule: async (
      logs: Logs,
      scope: RuleScope,
      id: string,
    ): Promise<FoundDetail> => {
      const found = await readHooks(logs, scope);
      if (typeof found === "string") return found;
      const { records, range } = found;
      const ranges = found.ranges?.ranges ?? [];
      const { sources, rules } = await readPlacedRules(found, scope);
      const row = rules.rows.find((rule) => rule.id === id);
      const counts = rules.details.get(id);
      if (row === undefined || counts === undefined) return "not-found";

      return {
        row,
        scenes: [],
        ...counts,
        byProject: null,
        ...buildRuleDetail({
          row,
          judgments: splitTests(sources.judgments, records.facts).real,
          range,
          placeOf: judgedPlacesOf(ranges),
          projects: ranges.map(({ project, read }) => ({
            project,
            drifts: gatherRuleDrift(read),
            rules: sources.repoRules.filter(({ repo }) => repo === project),
          })),
        }),
        patterns: null,
        nextCounts: null,
        fixedAt: "unknown",
      };
    },
    readHook: async (
      logs: Logs,
      scope: RuleScope,
      name: string,
    ): Promise<FoundDetail> => {
      const found = await readHooks(logs, scope);
      if (typeof found === "string") return found;
      const own = findRow(found, "hook", name);
      if (own === null) return "not-found";
      const { row, counted } = own;
      const { records, range, placed } = found;
      const { projectOf, drifts } = placed;

      return {
        ...NOT_FOR_HOOKS,
        row,
        scenes: scenesOf(found, counted),
        byProject:
          projectOf === null
            ? []
            : detailByProject({
                row,
                lines: records.hookLog.lines.filter((line) =>
                  isIn(range, line),
                ),
                drifts,
                projectOf,
              }),
        patterns: patternCounts({ blocks: counted, facts: records.facts }),
        nextCounts: countNextsOf(found, counted),
      };
    },
    readUnnamedHook: async (
      logs: Logs,
      scope: RuleScope,
      kind: Exclude<HookBlockRecord["kind"], "hook">,
    ): Promise<FoundDetail> => {
      const found = await readHooks(logs, scope);
      if (typeof found === "string") return found;
      const own = findRow(found, kind, "");
      if (own === null) return "not-found";

      return {
        ...NOT_FOR_HOOKS,
        row: own.row,
        scenes: scenesOf(found, own.counted),
        byProject: null,
        patterns: null,
        nextCounts: null,
      };
    },
  };
};
