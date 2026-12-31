import { access } from "node:fs/promises";
import { basename } from "node:path";
import { type Config, isInside } from "./config.ts";
import type {
  ApiErrorKey,
  PeriodDays,
  RuleDetailResponse,
  RulesResponse,
  StatusResponse,
} from "./contract.ts";
import type { Logs } from "./logs.ts";
import {
  blockedByRepo,
  buildHookRows,
  createHookOf,
  type ReadResults,
} from "./model/hook-rows.ts";
import { orderRows, type RepoOf, type SessionFacts } from "./model/rows.ts";
import { buildRuleRows } from "./model/rule-rows.ts";
import { buildScenes, groupByCall, patternCounts } from "./model/scenes.ts";
import { mapInBatches } from "./sources/file-memory.ts";
import {
  findRepoRoot,
  readRuleFiles,
  type RepoRules,
} from "./sources/rule-files.ts";
import { findStartFolder, type SessionIndex } from "./sources/session-index.ts";
import {
  findSubagentFiles,
  type SessionEvents,
  sessionOfFile,
} from "./sources/session-log.ts";

/** `lastDay`는 `isDay`를 지난 글자다. */
export type Period = { days: PeriodDays; lastDay: string };
/** `null`이면 고르지 않은 것이다. */
export type RuleScope = { project: string | null; period: Period | null };

type Settings = {
  config: Pick<Config, "tempRoots">;
  home: string;
  now: () => Date;
  index: SessionIndex;
};
type Records = Awaited<ReturnType<typeof readRecords>>;
type Model = ReturnType<typeof buildModel>;
type Detail = Omit<RuleDetailResponse, "measured">;
type FoundDetail = Detail | Extract<ApiErrorKey, "not-found">;

type Session = {
  id: string;
  startFolder: string | null;
  test: boolean;
  /** 세션 파일과 서브에이전트의 파일마다 하나다. 막힌 적이 없거나 행동을 읽지 않았으면 비어 있다. */
  files: SessionEvents[];
};

type BlockedFiles = Map<string, SessionEvents[]>;

/** 색인을 다 만들었으면 모든 세션을, 만드는 중이면 거절된 세션만 지금 파일에 맞춘다. */
const refreshBlocks = async (
  { ruleLog, sessionFiles }: Logs,
  index: SessionIndex,
): Promise<void> => {
  const denied = new Set(ruleLog.denies.map(({ session }) => session));
  const isReady = index.state().state === "ready";
  const files = await mapInBatches(
    [...sessionFiles].filter(([id]) => isReady || denied.has(id)),
    async ([, file]) => [file, ...(await findSubagentFiles(file))],
  );
  await index.refresh(files.flat());
};

const resultsOf = (
  { sessionFiles, removedCalls }: Logs,
  index: SessionIndex,
): ReadResults => {
  if (sessionFiles.size === 0) return { none: "no-record" };
  if (index.state().state === "building") return { none: "counting" };

  return index.blockedResults().flatMap(({ file, ...result }) => {
    const session = sessionOfFile(file);

    return sessionFiles.has(session) && !removedCalls.has(result.call)
      ? [{ ...result, session }]
      : [];
  });
};

const sessionsIn = (lines: { session: string | null }[]) =>
  new Set(lines.flatMap(({ session }) => session ?? []));

const resultSessions = (results: ReadResults) =>
  sessionsIn("none" in results ? [] : results);

/** 거절 줄 · 훅 기록의 막음 · 막힌 결과가 있는 세션이다. */
const readBlockedFiles = async (
  { ruleLog, hookLog, sessionFiles }: Logs,
  results: ReadResults,
  index: SessionIndex,
): Promise<BlockedFiles> => {
  const blocked = sessionsIn([
    ...ruleLog.denies,
    ...hookLog.lines.filter(({ outcome }) => outcome === "blocked"),
  ]).union(resultSessions(results));

  return new Map(
    await mapInBatches(
      [...sessionFiles].filter(([id]) => blocked.has(id)),
      async ([id, file]) => {
        const paths = [file, ...(await findSubagentFiles(file))];

        return [
          id,
          paths.flatMap((path) => index.eventsOf(path) ?? []),
        ] as const;
      },
    ),
  );
};

const sessionsInLogs = ({ ruleLog, hookLog }: Logs) =>
  sessionsIn([
    ...ruleLog.denies,
    ...ruleLog.judgments,
    ...ruleLog.loads,
    ...hookLog.lines,
  ]);

const readSessions = (
  files: [string, string][],
  blockedFiles: BlockedFiles,
  { config: { tempRoots }, index }: Settings,
): Promise<Session[]> =>
  mapInBatches(files, async ([id, file]) => {
    const startFolder = await findStartFolder(index, file);

    return {
      id,
      startFolder,
      test:
        startFolder !== null &&
        tempRoots.some((root) => isInside(startFolder, root)),
      files: blockedFiles.get(id) ?? [],
    };
  });

const factsOf = (sessions: Session[]): SessionFacts =>
  new Map(
    sessions
      .filter(({ startFolder }) => startFolder !== null)
      .map(({ id, test, files }) => [
        id,
        {
          test,
          messageOf: new Map(
            files
              .flatMap(({ events }) => events)
              .flatMap((event) =>
                event.kind === "call"
                  ? [[event.call, event.message] as const]
                  : [],
              ),
          ),
        },
      ]),
  );

const isThere = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

const readRepos = async (sessions: Session[], home: string) => {
  const startFolders = new Set(
    sessions.flatMap(({ startFolder, test }) =>
      startFolder === null || test ? [] : startFolder,
    ),
  );
  const found = await mapInBatches([...startFolders], async (startFolder) => {
    const root = await findRepoRoot(startFolder, home);

    return {
      startFolder,
      root,
      isGone: root === null && !(await isThere(startFolder)),
    };
  });
  const roots = [...new Set(found.flatMap(({ root }) => root ?? []))];
  const read = await mapInBatches(roots, async (root) => ({
    root,
    rules: await readRuleFiles(root),
  }));

  return {
    rootOf: new Map(found.map(({ startFolder, root }) => [startFolder, root])),
    rules: read.flatMap(({ rules }): RepoRules[] => (rules ? [rules] : [])),
    unreadable: [
      ...new Set([
        ...found
          .filter(({ isGone }) => isGone)
          .map(({ startFolder }) => basename(startFolder)),
        ...read
          .filter(({ rules }) => rules === null)
          .map(({ root }) => basename(root)),
      ]),
    ].sort(),
  };
};

const readRecords = async (
  settings: Settings,
  logs: Logs,
  results: ReadResults,
  blockedFiles: BlockedFiles,
) => {
  const inLogs = sessionsInLogs(logs);
  const named = inLogs.union(resultSessions(results));
  const sessions = await readSessions(
    [...logs.sessionFiles].filter(([id]) => named.has(id)),
    blockedFiles,
    settings,
  );
  for (const { kind, lines } of logs.ruleLog.unreadKinds) {
    console.log(`읽지 않는 종류: ${kind} ${lines}줄`);
  }

  return {
    ...logs,
    results,
    sessions,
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

const buildModel = (records: Records, now: Date) => {
  const { ruleLog, hookLog, results, sessions, repos } = records;
  const { denies, judgments, loads } = ruleLog;
  const facts = factsOf(sessions);
  const repoOf = createRepoOf(records);
  const hooks = buildHookRows({
    denies,
    hookLines: hookLog.lines,
    results,
    sessions: facts,
    hasRuleLog: ruleLog.first !== null,
  });
  const rules = buildRuleRows({
    judgments,
    loads,
    repoRules: repos.rules,
    sessions: facts,
    repoOf,
  });

  return { records, facts, repoOf, hooks, rules, now };
};

const hookScenes = ({ records, facts, repoOf, now }: Model, id: string) => {
  const { ruleLog, hookLog, sessions } = records;
  const rowOf = createHookOf({
    denies: ruleLog.denies,
    hookLines: hookLog.lines,
  });
  const denies = ruleLog.denies.filter((deny) => rowOf(deny) === id);

  const { scenes, nextCounts } = buildScenes({
    denies,
    rowOf,
    sessions: new Map(sessions.map(({ id: key, files }) => [key, files])),
    facts,
    denyOfCall: groupByCall(ruleLog.denies),
    now,
  });

  return {
    denies,
    patterns: patternCounts({ denies, rowOf, facts }),
    scenes: scenes.map((scene) => ({ ...scene, repo: repoOf(scene) })),
    nextCounts,
  };
};

const NOT_FOR_HOOKS = {
  violationRateByWork: null,
  fixedAt: "unknown",
} as const satisfies Partial<RuleDetailResponse>;

export const createRuleReader = (settings: Settings) => {
  const { now, index } = settings;

  const readModel = async (logs: Logs) => {
    await refreshBlocks(logs, index);
    const results = resultsOf(logs, index);
    const blockedFiles = await readBlockedFiles(logs, results, index);

    return buildModel(
      await readRecords(settings, logs, results, blockedFiles),
      now(),
    );
  };

  return {
    /** 막힌 세션의 행동을 읽지 않는다. 상태가 그것을 다 읽기 전에도 답하게 한다. */
    readGaps: async (
      logs: Logs,
    ): Promise<
      Pick<
        StatusResponse,
        "undividedLines" | "unreadableRepos" | "offListHooks"
      >
    > => {
      const { records, hooks, rules } = buildModel(
        await readRecords(settings, logs, resultsOf(logs, index), new Map()),
        now(),
      );

      return {
        undividedLines: hooks.undividedLines + rules.undividedLines,
        unreadableRepos: records.repos.unreadable,
        offListHooks: hooks.offListHooks,
      };
    },
    readRules: async (
      logs: Logs,
      { project, period }: RuleScope,
    ): Promise<Omit<RulesResponse, "measured">> => {
      const { hooks, rules } = await readModel(logs);

      return {
        project,
        days: period?.days ?? null,
        lastDay: period?.lastDay ?? null,
        recordedFrom: { blocks: null },
        nextCounts: [],
        noProjectBlocks: 0,
        rows: orderRows([...hooks.rows, ...rules.rows]),
        judgments: rules.totals,
      };
    },
    readRule: async (logs: Logs, id: string): Promise<FoundDetail> => {
      const { rules } = await readModel(logs);
      const row = rules.rows.find((rule) => rule.id === id);
      const counts = rules.details.get(id);
      if (row === undefined || counts === undefined) return "not-found";

      return {
        row,
        scenes: [],
        ...counts,
        byProject: null,
        patterns: null,
        nextCounts: null,
        fixedAt: "unknown",
      };
    },
    readHook: async (logs: Logs, name: string): Promise<FoundDetail> => {
      const model = await readModel(logs);
      const { hooks, facts, repoOf } = model;
      const row = hooks.rows.find(
        ({ kind, id }) => kind === "hook" && id === name,
      );
      if (row === undefined) return "not-found";

      const { denies, patterns, scenes, nextCounts } = hookScenes(model, name);

      return {
        ...NOT_FOR_HOOKS,
        pairs: [],
        row,
        scenes,
        byRepo: blockedByRepo({ denies, sessions: facts, repoOf }),
        byProject: [],
        patterns,
        nextCounts,
      };
    },
    readUnknownHook: async (logs: Logs): Promise<FoundDetail> => {
      const model = await readModel(logs);
      const row = model.hooks.rows.find(({ kind }) => kind === "hook-unknown");
      if (row === undefined) return "not-found";

      return {
        ...NOT_FOR_HOOKS,
        pairs: [],
        row,
        scenes: hookScenes(model, row.id).scenes,
        byRepo: [],
        byProject: null,
        patterns: null,
        nextCounts: null,
      };
    },
  };
};
