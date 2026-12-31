import type {
  Count,
  NoCountKey,
  Ratio,
  RuleDetailResponse,
  RuleRow,
  StatusResponse,
} from "../contract.ts";
import { type HookLine, sawTarget } from "../sources/hook-log.ts";
import {
  type BlockedResult,
  type BlockSources,
  gatherBlocks,
  type HookBlockRecord,
  isFromPlugin,
} from "./blocks.ts";
import { type HookDrift, hookGroupOf } from "./hook-drift.ts";
import { isIn, type Range } from "./range-records.ts";
import {
  blockKeyOf,
  countUndivided,
  firstMsOf,
  NO_RECORD,
  type RowStatus,
  type SessionFacts,
  splitTests,
  statusOf,
  watching,
} from "./rows.ts";
import { DAILY_DAYS, MIN_SESSIONS } from "./status-words.ts";

export { createHookOf } from "./blocks.ts";

/** 읽지 못했으면 까닭이다. */
export type ReadResults =
  BlockedResult[] | { none: Extract<NoCountKey, "no-record" | "counting"> };

/** 어느 프로젝트인지 모르는 세션이면 `null`이다. */
export type ProjectOf = (session: string | null) => string | null;

type RowContext = {
  sessions: SessionFacts;
  /** 막음 기록의 시작이다. 한 줄도 없으면 `null`이다. */
  firstBlockMs: number | null;
  /** 세션 기록을 읽지 못해 가를 수 없으면 `null`이다. */
  projectOf: ProjectOf | null;
  /** `project`가 `null`이면 모든 프로젝트다. */
  scope: { project: string | null; range: Range };
};
type HookRowsInput = Omit<BlockSources, "results"> &
  RowContext & {
    results: ReadResults;
    /** 고른 프로젝트마다의 것을 이었다. 같은 훅이 여러 번 든다. */
    drifts: HookDrift[];
  };
type HookRows = {
  rows: RuleRow[];
  /** 줄마다의 막은 횟수에 든 막힘이다. */
  counted: HookBlockRecord[];
  noProjectBlocks: number;
  undividedLines: number;
  offListHooks: StatusResponse["offListHooks"];
};

/** 한 메시지에서 같이 막힌 호출들이다. */
type Block<Line> = { session: string | null; lines: Line[] };
type BlockCounts = {
  blocked: number;
  againInSession: number;
  /** 같은 세션 안에서 다시 막힌 세션의 수다. */
  againSessions: number;
  sessions: number;
};
type RunCounts = {
  ran: number;
  skipped: number;
  unseen: number;
  blocked: number;
};

/** 하네스 플러그인 1.14.0의 훅에서 모았다. */
const OFF_LIST_NAMES = new Set([
  "rule-log-judge",
  "rule-log-loaded",
  "rule-log-after-compact",
  "rule-log-signal",
  "rule-log-observe",
  "rule-log-sweep",
  "review-status",
  "conductor-context",
  "identifier-session",
  "cadence-reminder",
  "auto-format",
  "prod-db-check",
]);
const OFF_LIST_PREFIX = "rule-log-";

const isOffListName = (name: string) =>
  OFF_LIST_NAMES.has(name) || name.startsWith(OFF_LIST_PREFIX);

const blocksOf = <Line extends { session: string | null; call: string | null }>(
  lines: Line[],
  sessions: SessionFacts,
): Block<Line>[] =>
  [...Map.groupBy(lines, (line) => blockKeyOf(line, sessions)).values()].map(
    (together) => ({
      session: together[0]?.session ?? null,
      lines: together,
    }),
  );

const countBlocks = (
  blocks: Pick<Block<unknown>, "session">[],
): BlockCounts => {
  const blockSessions = blocks.flatMap(({ session }) => session ?? []);
  const perSession = [
    ...Map.groupBy(blockSessions, (session) => session).values(),
  ].map((same) => same.length);

  return {
    blocked: blocks.length,
    againInSession: blockSessions.length - perSession.length,
    againSessions: perSession.filter((count) => count > 1).length,
    sessions: perSession.length,
  };
};

/** 이 컴퓨터의 시간대로 본 `YYYY-MM-DD`다. */
export const dayKey = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

/** `last`의 날로 끝나고 이른 날부터다. */
export const daysUntil = (last: Date): string[] =>
  Array.from({ length: DAILY_DAYS }, (_, index) =>
    dayKey(
      new Date(
        last.getFullYear(),
        last.getMonth(),
        last.getDate() - (DAILY_DAYS - 1 - index),
      ),
    ),
  );

const countRuns = (lines: HookLine[]): RunCounts => {
  const count = (matches: (line: HookLine) => boolean) =>
    lines.filter(matches).length;

  return {
    ran: count(({ outcome }) => sawTarget(outcome)),
    skipped: count(({ outcome }) => outcome === "skipped"),
    unseen: count(({ outcome }) => outcome === "unseen"),
    blocked: count(({ outcome }) => outcome === "blocked"),
  };
};

/** `blocks`가 `null`이면 막음이 없었는지를 모른다. */
const hookStatus = (blocks: BlockCounts | null, runs: RunCounts): RowStatus => {
  if (blocks !== null) {
    const { againSessions, sessions, blocked } = blocks;
    if (againSessions >= MIN_SESSIONS["again-in-session"]) {
      return statusOf("again-in-session", againSessions);
    }
    if (sessions >= MIN_SESSIONS["again-across-sessions"]) {
      return statusOf("again-across-sessions", sessions);
    }
    if (blocked > 0) return statusOf("awaiting-judgment", blocked);
    if (runs.ran > 0) return statusOf("never-hit", runs.ran);
  }

  const { ran, skipped, unseen } = runs;
  if (ran > 0) return watching("watching-other", null);
  if (skipped > 0 && unseen === 0) return statusOf("nothing-to-see", skipped);
  if (skipped === 0 && unseen === 0) return statusOf("no-record", null);
  if (skipped === 0) return watching("watching-errors-only", unseen);

  return watching("watching-other", null);
};

const countByProject = (
  blocks: Block<HookBlockRecord>[],
  projectOf: ProjectOf,
): RuleRow["byProject"] => {
  const projects = blocks.flatMap(({ session }) => projectOf(session) ?? []);

  return [...Map.groupBy(projects, (project) => project)]
    .map(([project, same]) => ({ project, blocked: same.length }))
    .sort((a, b) => b.blocked - a.blocked || (a.project < b.project ? -1 : 1));
};

const blockedAtOf = (blocks: Block<HookBlockRecord>[]) =>
  blocks
    .flatMap(({ lines }) => firstMsOf(lines) ?? [])
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms).toISOString());

/** `records`는 한 줄의 것이고, `startMs`보다 앞에서 끝나는 기간은 셀 수 없다. */
const countInScope = (
  records: HookBlockRecord[],
  startMs: number | null,
  { sessions, projectOf, scope: { range } }: RowContext,
) => {
  const { real, test } = splitTests(records, sessions);
  const isKnown = ({ session }: HookBlockRecord) =>
    projectOf === null || projectOf(session) !== null;
  const isRecorded = startMs !== null && startMs < range.toMs;
  const inRange = isRecorded ? real.filter((line) => isIn(range, line)) : [];
  const counted = inRange.filter(isKnown);
  const blocks = blocksOf(counted, sessions);
  const noProject = inRange.filter((line) => !isKnown(line));

  return {
    isRecorded,
    counted,
    blocks,
    everBlocks: blocksOf(real.filter(isKnown), sessions),
    noProjectBlocks: blocksOf(noProject, sessions).length,
    cells: {
      blocked: isRecorded ? { value: blocks.length } : NO_RECORD,
      blockedAt: blockedAtOf(blocks),
      guessed: blocks.filter(({ lines }) =>
        lines.every(({ guessed }) => guessed),
      ).length,
      byProject: projectOf === null ? [] : countByProject(blocks, projectOf),
      test: {
        blocked: test.filter((line) => isIn(range, line)).length,
        judged: 0,
      },
    } satisfies Partial<RuleRow>,
  };
};

const runCells = (
  lines: HookLine[],
  firstRunMs: number | null,
  range: Range,
): Pick<RuleRow, "ran" | "skipped" | "unseen" | "blockedRate"> => {
  const isRecorded =
    lines.length > 0 && firstRunMs !== null && firstRunMs < range.toMs;
  const runs = countRuns(lines.filter((line) => isIn(range, line)));
  const countOf = (value: number): Count =>
    isRecorded ? { value } : NO_RECORD;

  return {
    ran: countOf(runs.ran),
    skipped: countOf(runs.skipped),
    unseen: countOf(runs.unseen),
    blockedRate:
      runs.ran > 0 ? { part: runs.blocked, whole: runs.ran } : NO_RECORD,
  };
};

/** 프로젝트마다의 수를 더한다. 작업의 열쇠는 다른 프로젝트의 것과 같을 수 있다. */
const sumDrifts = (drifts: HookDrift[]) =>
  drifts.reduce(
    (sum, { drifted, seen }) => ({
      part: sum.part + drifted.size,
      whole: sum.whole + seen.size,
    }),
    { part: 0, whole: 0 },
  );

type RowBlocks = Pick<
  ReturnType<typeof countInScope>,
  "counted" | "noProjectBlocks"
> & { row: RuleRow };

const hookRow = (
  id: string,
  {
    records,
    lines,
    firstRunMs,
    drifts,
  }: {
    records: HookBlockRecord[];
    lines: HookLine[];
    firstRunMs: number | null;
    /** 세지 못했으면 까닭이다. */
    drifts: HookDrift[] | typeof NO_RECORD;
  },
  context: RowContext,
): RowBlocks => {
  const { firstBlockMs, scope } = context;
  const found = countInScope(records, firstBlockMs, context);
  const { isRecorded, counted, blocks, everBlocks, noProjectBlocks } = found;
  const counts = countBlocks(blocks);
  const ever = firstBlockMs === null ? null : countBlocks(everBlocks);
  const blockCount = (value: number): Count =>
    isRecorded ? { value } : NO_RECORD;
  const drifted: Ratio =
    isRecorded && !("none" in drifts) ? sumDrifts(drifts) : NO_RECORD;

  return {
    counted,
    noProjectBlocks,
    row: {
      kind: "hook",
      id,
      strength: null,
      ...hookStatus(ever, countRuns(lines)),
      ...found.cells,
      againInSession: blockCount(counts.againInSession),
      sessions: blockCount(counts.sessions),
      ...runCells(lines, firstRunMs, scope.range),
      judgments: null,
      violationRate: null,
      noSession: counted.filter(({ session }) => session === null).length,
      group: hookGroupOf({
        blocked: blocks.length,
        drifted: "part" in drifted ? drifted.part : 0,
      }),
      drifted,
      blockedEver: ever === null ? NO_RECORD : { value: ever.blocked },
    },
  };
};

const unnamedHookRow = (
  kind: Exclude<HookBlockRecord["kind"], "hook">,
  records: HookBlockRecord[],
  context: RowContext,
): RowBlocks => {
  /** 규칙 기록과 훅 기록이 없어도 막힌 결과로 안다. */
  const startMs = firstMsOf([
    { atMs: context.firstBlockMs ?? -Infinity },
    ...records,
  ]);
  const { cells, ...found } = countInScope(records, startMs, context);

  return {
    ...found,
    row: {
      kind,
      id: "",
      strength: null,
      status: null,
      reason: null,
      ...cells,
      againInSession: NO_RECORD,
      sessions: NO_RECORD,
      ran: NO_RECORD,
      skipped: NO_RECORD,
      unseen: NO_RECORD,
      blockedRate: NO_RECORD,
      judgments: null,
      violationRate: null,
      noSession: 0,
      group: null,
      drifted: null,
      blockedEver: null,
    },
  };
};

const buildUnnamedRows = (
  blocks: HookBlockRecord[],
  results: ReadResults,
  context: RowContext,
): RowBlocks[] => {
  const blocksByKind = Map.groupBy(blocks, ({ kind }) => kind);
  const outsideOf = (records: HookBlockRecord[]) =>
    unnamedHookRow("hook-outside", records, context);
  const unread = outsideOf([]);
  const unknown = blocksByKind.get("hook-unknown") ?? [];

  return [
    "none" in results
      ? { ...unread, row: { ...unread.row, blocked: results } }
      : outsideOf(blocksByKind.get("hook-outside") ?? []),
    ...(unknown.length > 0
      ? [unnamedHookRow("hook-unknown", unknown, context)]
      : []),
  ];
};

/** `blocks`는 `gatherBlocks`가 이은 모든 막힘이다. */
export const buildRowsOfBlocks = ({
  blocks,
  denies,
  hookLines,
  results,
  drifts,
  ...context
}: HookRowsInput & { blocks: HookBlockRecord[] }): HookRows => {
  const { projectOf, scope } = context;
  const inProject = ({ session }: { session: string | null }) =>
    scope.project === null || projectOf?.(session) === scope.project;
  const realLines = hookLines.filter(({ test }) => !test);
  const blockingHooks = new Set(blocks.map(({ hook }) => hook));
  const isOffList = (name: string) =>
    isOffListName(name) && !blockingHooks.has(name);

  const ownBlocks = blocks.filter(inProject);
  const recordsByHook = Map.groupBy(
    ownBlocks.filter(({ kind }) => kind === "hook"),
    ({ hook }) => hook,
  );
  const linesByHook = Map.groupBy(
    realLines.filter(inProject),
    ({ hook }) => hook,
  );
  const names = new Set([
    ...hookLines.filter(inProject).map(({ hook }) => hook),
    ...recordsByHook.keys(),
  ]);
  const firstRunMs = firstMsOf(realLines);
  const driftsByHook = Map.groupBy(drifts, ({ hook }) => hook);
  const hasSessions =
    projectOf !== null && !("none" in results && results.none === "no-record");

  const found = [
    ...[...names]
      .filter((name) => !isOffList(name))
      .map((name) =>
        hookRow(
          name,
          {
            records: recordsByHook.get(name) ?? [],
            lines: linesByHook.get(name) ?? [],
            firstRunMs,
            drifts: hasSessions ? (driftsByHook.get(name) ?? []) : NO_RECORD,
          },
          context,
        ),
      ),
    ...buildUnnamedRows(ownBlocks, results, context),
  ];

  return {
    rows: found.map(({ row }) => row),
    counted: found.flatMap(({ counted }) => counted),
    noProjectBlocks: found.reduce((sum, row) => sum + row.noProjectBlocks, 0),
    undividedLines: countUndivided(
      denies.filter(isFromPlugin),
      context.sessions,
    ),
    offListHooks: [...Map.groupBy(realLines, ({ hook }) => hook)]
      .filter(([name]) => isOffList(name))
      .map(([name, lines]) => ({
        name,
        lines: lines.length,
        inTable: OFF_LIST_NAMES.has(name),
      }))
      .sort((a, b) => (a.name < b.name ? -1 : 1)),
  };
};

/** 막지 않았어도 그 훅이 돈 프로젝트는 든다. 막음을 세지 못한 기간이면 비어 있다. */
export const detailByProject = ({
  row,
  lines,
  drifts,
  projectOf,
}: {
  row: RuleRow;
  /** 고른 기간의 훅 기록이다. */
  lines: HookLine[];
  /** 고른 프로젝트마다 하나다. */
  drifts: { project: string; drifts: HookDrift[] }[];
  projectOf: ProjectOf;
}): NonNullable<RuleDetailResponse["byProject"]> => {
  if ("none" in row.blocked) return [];
  const isCounted = row.drifted !== null && "part" in row.drifted;
  const blockedOf = new Map(
    row.byProject.map(({ project, blocked }) => [project, blocked]),
  );
  const ranIn = new Set(
    lines
      .filter(
        ({ hook, outcome, test }) =>
          hook === row.id && sawTarget(outcome) && !test,
      )
      .map(({ session }) => projectOf(session)),
  );

  return drifts
    .filter(({ project }) => blockedOf.has(project) || ranIn.has(project))
    .map(({ project, drifts: own }) => ({
      project,
      blocked: blockedOf.get(project) ?? 0,
      drifted: isCounted
        ? sumDrifts(own.filter(({ hook }) => hook === row.id))
        : NO_RECORD,
    }))
    .sort((a, b) => b.blocked - a.blocked || (a.project < b.project ? -1 : 1));
};

export const buildHookRows = (input: HookRowsInput): HookRows => {
  const { denies, hookLines, results } = input;

  return buildRowsOfBlocks({
    ...input,
    blocks: gatherBlocks({
      denies,
      hookLines,
      results: "none" in results ? [] : results,
    }),
  });
};
