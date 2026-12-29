import type { NoCountKey, ReasonKey, RuleRow, StatusKey } from "../contract.ts";

/** 세션 기록을 읽지 못한 세션은 없다. `messageOf`는 부른 번호에서 메시지 번호로 간다. */
export type SessionFacts = Map<
  string,
  { test: boolean; messageOf: Map<string, string> }
>;

type SessionLine = { session: string | null };

export type RepoOf = (line: SessionLine & { repo: string }) => string;

export type RowStatus = Pick<RuleRow, "status" | "reason">;

export const NO_RECORD: { none: NoCountKey } = { none: "no-record" };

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

export const statusOf = (
  key: Exclude<StatusKey, "watching">,
  n: number | null,
): RowStatus => ({ status: key, reason: { key, n } });

export const watching = (key: ReasonKey, n: number | null): RowStatus => ({
  status: "watching",
  reason: { key, n },
});
