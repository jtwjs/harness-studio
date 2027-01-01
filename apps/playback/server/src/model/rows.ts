import type {
  NoCountKey,
  ReasonKey,
  RowKind,
  RuleGroup,
  RuleRow,
  StatusKey,
} from "../contract.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";
import { isBlockedCall } from "./blocks.ts";

/** 세션 기록을 읽지 못한 세션은 없다. `messageOf`는 부른 번호에서 메시지 번호로 간다. */
export type SessionFacts = Map<
  string,
  { test: boolean; messageOf: Map<string, string> }
>;

type SessionLine = { session: string | null };

export type RepoOf = (line: SessionLine & { repo: string }) => string;

export type RowStatus = Pick<RuleRow, "status" | "reason">;

export const NO_RECORD: { none: NoCountKey } = { none: "no-record" };

/** 글 규칙에는 값이 없는 칸이다. */
export const NOT_COUNTED = {
  blockedAt: [],
  guessed: 0,
  byProject: [],
  blockedEver: null,
} satisfies Partial<RuleRow>;

/** 훅에는 값이 없는 칸이다. */
export const NOT_JUDGED = {
  judgments: null,
  violationRate: null,
  violatedAt: [],
  judgedAt: [],
  judgedEver: null,
  files: [],
} satisfies Partial<RuleRow>;

/** 프로젝트마다의 수를 더한다. 작업의 열쇠와 브랜치의 이름은 다른 프로젝트의 것과 같을 수 있다. */
export const sumDrifts = (
  drifts: { drifted: Set<string>; seen: Set<string> }[],
) =>
  drifts.reduce(
    (sum, { drifted, seen }) => ({
      part: sum.part + drifted.size,
      whole: sum.whole + seen.size,
    }),
    { part: 0, whole: 0 },
  );

export const firstMsOf = (lines: { atMs: number }[]): number | null =>
  lines.length === 0
    ? null
    : lines.reduce((first, { atMs }) => Math.min(first, atMs), Infinity);

/** 막음 기록의 시작이다. 규칙 기록의 폴더가 없어도 훅 기록의 막음부터 센다. */
export const firstBlockMsOf = (
  denies: Deny[],
  hookLines: HookLine[],
): number | null => firstMsOf([...denies, ...hookLines.filter(isBlockedCall)]);

export const factOf = ({ session }: SessionLine, sessions: SessionFacts) =>
  session === null ? undefined : sessions.get(session);

export const splitTests = <Line extends SessionLine>(
  lines: Line[],
  sessions: SessionFacts,
) => {
  const isTest = (line: Line) => factOf(line, sessions)?.test === true;

  return {
    real: lines.filter((line) => !isTest(line)),
    test: lines.filter(isTest),
  };
};

/** 시험인지 가리지 못하는 줄의 수다. */
export const countUndivided = (lines: SessionLine[], sessions: SessionFacts) =>
  lines.filter((line) => factOf(line, sessions) === undefined).length;

/** 한 메시지에서 같이 막힌 줄은 같은 값이고, 메시지를 모르는 줄은 저마다 다른 값이다. */
export const blockKeyOf = <Line extends SessionLine & { call: string | null }>(
  line: Line,
  sessions: SessionFacts,
): string | Line => {
  const message =
    line.call === null
      ? undefined
      : factOf(line, sessions)?.messageOf.get(line.call);

  return message === undefined ? line : JSON.stringify([line.session, message]);
};

export const statusOf = (
  key: Exclude<StatusKey, "watching">,
  n: number | null,
): RowStatus => ({ status: key, reason: { key, n } });

export const watching = (key: ReasonKey, n: number | null): RowStatus => ({
  status: "watching",
  reason: { key, n },
});

const KIND_ORDER = [
  "hook",
  "hook-outside",
  "hook-unknown",
  "rule",
] as const satisfies RowKind[];

const kindRank = ({ kind }: RuleRow) => KIND_ORDER.indexOf(kind);

const RULE_GROUP_ORDER: RuleRow["group"][] = [
  "violated",
  "kept",
  "never-hit",
  "not-judged",
] satisfies RuleGroup[];

const ruleGroupRank = ({ kind, group }: RuleRow) =>
  kind === "rule" ? RULE_GROUP_ORDER.indexOf(group) : 0;

const driftedRank = ({ drifted }: RuleRow) =>
  drifted !== null && "part" in drifted ? drifted.part : -1;

const blockedRank = ({ blocked }: RuleRow) =>
  "value" in blocked ? blocked.value : -1;

const violatedRank = ({ judgments }: RuleRow) =>
  judgments !== null && "violated" in judgments ? judgments.violated : -1;

export const orderRows = (rows: RuleRow[]): RuleRow[] =>
  rows.toSorted(
    (a, b) =>
      kindRank(a) - kindRank(b) ||
      ruleGroupRank(a) - ruleGroupRank(b) ||
      driftedRank(b) - driftedRank(a) ||
      blockedRank(b) - blockedRank(a) ||
      violatedRank(b) - violatedRank(a) ||
      (a.id < b.id ? -1 : 1),
  );
