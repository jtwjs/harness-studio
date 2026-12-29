import type { NextKey, Scene } from "../contract.ts";
import type { Deny } from "../sources/rule-log.ts";
import type { SessionEvent, SessionEvents } from "../sources/session-log.ts";
import { blockKeyOf, factOf, type SessionFacts, splitTests } from "./rows.ts";
import { RUNNING_WITHIN_MS } from "./status-words.ts";

/** 거절 줄이 드는 목록의 줄이다. 훅을 모르면 빈 글자다. */
type RowOf = (deny: Deny) => string | null;

type CallEvent = Extract<SessionEvent, { kind: "call" }>;
type FoundNext =
  | { kind: "nothing" }
  | { kind: "user" }
  | { kind: "call"; call: string; failed: boolean | null };

type SceneNext = Pick<Scene, "next" | "nextPattern">;

const patternOf = (deny: Deny, rowOf: RowOf) => {
  const { rule } = deny;
  if (rule.includes("/")) return rule.slice(rule.indexOf("/") + 1);

  return rule === rowOf(deny) ? "" : rule;
};

const isSameRule = (deny: Deny, other: Deny, rowOf: RowOf) => {
  const row = rowOf(deny);
  if (row !== rowOf(other)) return false;

  return row !== "" || deny.rule === other.rule;
};

const callsIn = (events: SessionEvent[]) =>
  events.filter((event) => event.kind === "call");

const resultOf = (events: SessionEvent[], call: string) =>
  events
    .filter((event) => event.kind === "result")
    .find((event) => event.call === call);

/** 막힌 호출과 같은 메시지의 호출은 거절을 보기 전에 낸 것이라 건너뛴다. */
const findNext = (events: SessionEvent[], blocked: CallEvent): FoundNext => {
  const start = resultOf(events, blocked.call) ?? blocked;
  const later = events.slice(events.indexOf(start) + 1);
  const next = later
    .filter((event) => event.kind !== "result")
    .find(
      (event) => event.kind === "user" || event.message !== blocked.message,
    );

  if (next === undefined) return { kind: "nothing" };
  if (next.kind === "user") return { kind: "user" };

  return {
    kind: "call",
    call: next.call,
    failed: resultOf(later, next.call)?.failed ?? null,
  };
};

const only = (next: NextKey): SceneNext => ({ next, nextPattern: null });

const nextOf = (
  deny: Deny,
  found: FoundNext,
  {
    rowOf,
    denyOfCall,
    isRunning,
  }: {
    rowOf: RowOf;
    denyOfCall: Map<string, Deny[]>;
    isRunning: boolean;
  },
): SceneNext => {
  if (found.kind === "user") return only("user-interrupted");
  if (found.kind === "nothing") return only(isRunning ? "running" : "none");

  const nextDenies = denyOfCall.get(found.call) ?? [];
  const again = nextDenies.find((other) => isSameRule(deny, other, rowOf));
  if (again) {
    return { next: "blocked-again", nextPattern: patternOf(again, rowOf) };
  }
  if (nextDenies.length > 0) return only("blocked-other");
  if (found.failed === null) return only(isRunning ? "running" : "no-record");

  return only(found.failed ? "failure" : "success");
};

export const buildScenes = ({
  denies,
  rowOf,
  sessions,
  facts,
  denyOfCall,
  now,
}: {
  denies: Deny[];
  rowOf: RowOf;
  /** 읽지 못한 세션은 없거나 `null`이다. */
  sessions: Map<string, SessionEvents | null>;
  facts: SessionFacts;
  /** 거절 기록 전체에서 부른 번호로 찾는다. */
  denyOfCall: Map<string, Deny[]>;
  now: Date;
}): Scene[] => {
  const blockedTogether = Map.groupBy(denies, (deny) =>
    blockKeyOf(deny, facts),
  );

  return denies
    .toSorted((a, b) => b.atMs - a.atMs)
    .map((deny) => {
      const session =
        deny.session === null ? null : (sessions.get(deny.session) ?? null);
      const calls = callsIn(session?.events ?? []);
      const blocked = calls.find(({ call }) => call === deny.call);
      const sameMessage = calls.filter(
        ({ message }) => message === blocked?.message,
      );
      const together = new Set(
        blockedTogether.get(blockKeyOf(deny, facts))?.map(({ call }) => call),
      ).size;
      const isRunning =
        session !== null &&
        session.lastMs !== null &&
        now.getTime() - session.lastMs < RUNNING_WITHIN_MS;

      return {
        call: deny.call,
        at: deny.t,
        repo: deny.repo,
        branch: deny.branch,
        session: deny.session,
        tool: deny.tool,
        ruleValue: deny.rule,
        pattern: patternOf(deny, rowOf),
        together,
        alongside: blocked ? sameMessage.length - together : null,
        ...(session && blocked
          ? nextOf(deny, findNext(session.events, blocked), {
              rowOf,
              denyOfCall,
              isRunning,
            })
          : only("no-record")),
        after: "unknown",
        test: factOf(deny, facts)?.test === true,
      };
    });
};

/** 한 메시지에서 다른 상세가 같이 막히면 상세마다 한 번이다. */
export const patternCounts = ({
  denies,
  rowOf,
  facts,
}: {
  denies: Deny[];
  rowOf: RowOf;
  facts: SessionFacts;
}): { pattern: string; blocked: number }[] =>
  [
    ...Map.groupBy(splitTests(denies, facts).real, (deny) =>
      patternOf(deny, rowOf),
    ),
  ]
    .map(([pattern, same]) => ({
      pattern,
      blocked: new Set(same.map((deny) => blockKeyOf(deny, facts))).size,
    }))
    .sort((a, b) => b.blocked - a.blocked || (a.pattern < b.pattern ? -1 : 1));
