import type {
  Count,
  DayCount,
  RepoCounts,
  RuleRow,
  StatusResponse,
} from "../contract.ts";
import { type HookLine, sawTarget } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";
import {
  countUndivided,
  factOf,
  NO_RECORD,
  type RepoOf,
  type RowStatus,
  type SessionFacts,
  splitTests,
  statusOf,
  watching,
} from "./rows.ts";
import { DAILY_DAYS, MIN_SESSIONS } from "./status-words.ts";

type HookSources = { denies: Deny[]; hookLines: HookLine[] };

type RowContext = {
  sessions: SessionFacts;
  hasRuleLog: boolean;
  /** 받은 거절 줄 전체에서 가장 이른 시각이다. */
  firstDenyMs: number | null;
  now: Date;
};

/** 한 메시지에서 같이 막힌 호출들이다. */
type Block = { session: string | null; atMs: number };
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

const UNKNOWN_HOOK = "";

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

const isFromPlugin = (deny: Deny) => deny.origin !== "project";

const nameBeforeSlash = (rule: string) =>
  rule.includes("/") ? rule.slice(0, rule.indexOf("/")) : "";

/** 훅을 모르면 빈 글자를, 플러그인의 것이 아닌 훅의 줄이면 `null`을 내는 함수를 만든다. */
export const createHookOf = ({
  denies,
  hookLines,
}: HookSources): ((deny: Deny) => string | null) => {
  const names = new Set([
    ...hookLines.map(({ hook }) => hook),
    ...denies
      .filter(isFromPlugin)
      .flatMap(({ hook, rule }) => [hook ?? "", nameBeforeSlash(rule)]),
  ]);

  return (deny) => {
    if (!isFromPlugin(deny)) return null;
    if (deny.hook) return deny.hook;

    const named = nameBeforeSlash(deny.rule);
    if (named !== "") return named;

    return names.has(deny.rule) ? deny.rule : UNKNOWN_HOOK;
  };
};

/** 한 메시지에서 같이 막힌 줄은 같은 값이고, 메시지를 모르는 줄은 저마다 다른 값이다. */
const blockKeyOf = (deny: Deny, sessions: SessionFacts): string | Deny => {
  const message =
    deny.call === null
      ? undefined
      : factOf(deny, sessions)?.messageOf.get(deny.call);

  return message === undefined ? deny : JSON.stringify([deny.session, message]);
};

const blocksOf = (denies: Deny[], sessions: SessionFacts): Block[] =>
  [...Map.groupBy(denies, (deny) => blockKeyOf(deny, sessions)).values()].map(
    (together) => ({
      session: together[0]?.session ?? null,
      atMs: Math.min(...together.map(({ atMs }) => atMs)),
    }),
  );

const countBlocks = (blocks: Block[]): BlockCounts => {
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

const dayKey = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

/** 날은 서버가 도는 컴퓨터의 시각으로 가른다. */
export const dailyBlocked = ({
  blockedAt,
  firstDenyMs,
  now,
}: {
  blockedAt: number[];
  firstDenyMs: number | null;
  now: Date;
}): DayCount[] => {
  if (firstDenyMs === null) return [];

  const firstDay = dayKey(new Date(firstDenyMs));
  const blockedByDay = Map.groupBy(blockedAt, (ms) => dayKey(new Date(ms)));

  return Array.from({ length: DAILY_DAYS }, (_, index) =>
    dayKey(
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - (DAILY_DAYS - 1 - index),
      ),
    ),
  )
    .filter((day) => day >= firstDay)
    .map((day) => ({ day, blocked: blockedByDay.get(day)?.length ?? 0 }));
};

export const blockedByRepo = ({
  denies,
  sessions,
  repoOf,
}: {
  denies: Deny[];
  sessions: SessionFacts;
  repoOf: RepoOf;
}): RepoCounts[] =>
  [...Map.groupBy(splitTests(denies, sessions).real, repoOf)]
    .map(([repo, own]) => ({
      repo,
      blocked: { value: blocksOf(own, sessions).length },
      judgments: null,
    }))
    .sort((a, b) => (a.repo < b.repo ? -1 : 1));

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

const hookRow = (
  id: string,
  denies: Deny[],
  lines: HookLine[],
  { sessions, hasRuleLog, firstDenyMs, now }: RowContext,
): RuleRow => {
  const { real, test } = splitTests(denies, sessions);
  const blocks = blocksOf(real, sessions);
  const counts = countBlocks(blocks);
  const runs = countRuns(lines);
  const blockCount = (value: number): Count =>
    hasRuleLog ? { value } : NO_RECORD;
  const runCount = (value: number): Count =>
    lines.length > 0 ? { value } : NO_RECORD;

  return {
    kind: "hook",
    id,
    strength: null,
    ...hookStatus(hasRuleLog ? counts : null, runs),
    blocked: blockCount(counts.blocked),
    againInSession: blockCount(counts.againInSession),
    sessions: blockCount(counts.sessions),
    ran: runCount(runs.ran),
    skipped: runCount(runs.skipped),
    unseen: runCount(runs.unseen),
    blockedRate:
      runs.ran > 0 ? { part: runs.blocked, whole: runs.ran } : NO_RECORD,
    noSession: real.filter(({ session }) => session === null).length,
    daily: dailyBlocked({
      blockedAt: blocks.map(({ atMs }) => atMs),
      firstDenyMs,
      now,
    }),
    test: { blocked: test.length, judged: 0 },
  };
};

const unknownHookRow = (denies: Deny[], sessions: SessionFacts): RuleRow => {
  const { real, test } = splitTests(denies, sessions);

  return {
    kind: "hook-unknown",
    id: UNKNOWN_HOOK,
    strength: null,
    status: null,
    reason: null,
    blocked: { value: blocksOf(real, sessions).length },
    againInSession: NO_RECORD,
    sessions: NO_RECORD,
    ran: NO_RECORD,
    skipped: NO_RECORD,
    unseen: NO_RECORD,
    blockedRate: NO_RECORD,
    noSession: 0,
    daily: [],
    test: { blocked: test.length, judged: 0 },
  };
};

export const buildHookRows = ({
  denies,
  hookLines,
  sessions,
  hasRuleLog,
  now,
}: HookSources & Omit<RowContext, "firstDenyMs">): {
  rows: RuleRow[];
  undividedLines: number;
  offListHooks: StatusResponse["offListHooks"];
} => {
  const deniesByHook = Map.groupBy(denies, createHookOf({ denies, hookLines }));
  const linesByHook = Map.groupBy(
    hookLines.filter(({ test }) => !test),
    ({ hook }) => hook,
  );
  const isOffList = (name: string) =>
    isOffListName(name) && !deniesByHook.has(name);

  const firstDenyMs = denies.reduce<number | null>(
    (first, { atMs }) => (first === null ? atMs : Math.min(first, atMs)),
    null,
  );
  const unknownDenies = deniesByHook.get(UNKNOWN_HOOK) ?? [];
  const names = new Set([
    ...hookLines.map(({ hook }) => hook),
    ...[...deniesByHook.keys()].flatMap((name) => name ?? []),
  ]);
  const listed = [...names].filter(
    (name) => name !== UNKNOWN_HOOK && !isOffList(name),
  );

  return {
    rows: [
      ...listed.map((name) =>
        hookRow(
          name,
          deniesByHook.get(name) ?? [],
          linesByHook.get(name) ?? [],
          { sessions, hasRuleLog, firstDenyMs, now },
        ),
      ),
      ...(unknownDenies.length > 0
        ? [unknownHookRow(unknownDenies, sessions)]
        : []),
    ],
    undividedLines: countUndivided(denies.filter(isFromPlugin), sessions),
    offListHooks: [...linesByHook]
      .filter(([name]) => isOffList(name))
      .map(([name, lines]) => ({
        name,
        lines: lines.length,
        inTable: OFF_LIST_NAMES.has(name),
      }))
      .sort((a, b) => (a.name < b.name ? -1 : 1)),
  };
};
