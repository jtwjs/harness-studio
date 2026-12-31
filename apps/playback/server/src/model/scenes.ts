import type {
  NextCounts,
  NextKey,
  NoNextKey,
  Scene,
  SceneSourceResponse,
} from "../contract.ts";
import type { Deny } from "../sources/rule-log.ts";
import type { SessionEvent, SessionEvents } from "../sources/session-log.ts";
import { hookKeyOf } from "./blocks.ts";
import { blockKeyOf, factOf, type SessionFacts, splitTests } from "./rows.ts";
import { RUNNING_WITHIN_MS } from "./status-words.ts";

/** 거절 줄이 드는 목록의 줄이다. 훅을 모르면 빈 글자다. */
type RowOf = (deny: Deny) => string | null;

type CallEvent = Extract<SessionEvent, { kind: "call" }>;
export type FoundNext =
  | { kind: "nothing" }
  | { kind: "user" }
  | { kind: "call"; call: string; failed: boolean | null };

type SceneNext = Pick<Scene, "next" | "nextPattern">;
type DeniedScene = { deny: Deny; scene: Scene };

const NEXT_ORDER = [
  "success",
  "blocked-again",
  "blocked-other",
  "failure",
  "user-interrupted",
  "none",
  "running",
  "no-record",
] as const satisfies NextKey[];

const patternOf = (deny: Deny, rowOf: RowOf) => {
  const { rule } = deny;
  if (rule.includes("/")) return rule.slice(rule.indexOf("/") + 1);

  return rule === rowOf(deny) ? "" : rule;
};

const kindOfRow = (row: string | null) => {
  if (row === null) return "hook-outside";

  return row === "" ? "hook-unknown" : "hook";
};

const ruleKeyOf = (deny: Deny, rowOf: RowOf) => {
  const row = rowOf(deny);

  return hookKeyOf({
    kind: kindOfRow(row),
    hook: row ?? "",
    call: deny.call,
    deny,
  });
};

const callsIn = (events: SessionEvent[]) =>
  events.filter((event) => event.kind === "call");

const resultOf = (events: SessionEvent[], call: string) =>
  events
    .filter((event) => event.kind === "result")
    .find((event) => event.call === call);

/** 막힌 호출과 같은 메시지의 호출은 거절을 보기 전에 낸 것이라 건너뛴다. */
export const findNext = (
  events: SessionEvent[],
  blocked: CallEvent,
): FoundNext => {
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

const whyNoNext = (
  { kind }: Exclude<FoundNext, { kind: "call" }>,
  running: boolean,
): NoNextKey => {
  if (kind === "user") return "user-interrupted";

  return running ? "running" : "none";
};

/** 다음 행동이 같은 훅에 또 막히지 않았을 때의 끝이다. */
export const endAfter = (
  found: FoundNext,
  { isBlocked, isRunning }: { isBlocked: boolean; isRunning: boolean },
): Exclude<NextKey, "blocked-again"> => {
  if (found.kind !== "call") return whyNoNext(found, isRunning);
  if (isBlocked) return "blocked-other";
  if (found.failed === null) return isRunning ? "running" : "no-record";

  return found.failed ? "failure" : "success";
};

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
  const nextDenies =
    found.kind === "call" ? (denyOfCall.get(found.call) ?? []) : [];
  const again = nextDenies.find(
    (other) => ruleKeyOf(other, rowOf) === ruleKeyOf(deny, rowOf),
  );
  if (again) {
    return { next: "blocked-again", nextPattern: patternOf(again, rowOf) };
  }

  return only(endAfter(found, { isBlocked: nextDenies.length > 0, isRunning }));
};

/** 다른 에이전트의 행동이 섞이지 않게 막힌 호출이 든 파일 하나만 본다. */
const findBlocked = (files: SessionEvents[], call: string | null) => {
  for (const file of files) {
    const calls = callsIn(file.events);
    const blocked = calls.find((event) => event.call === call);
    if (blocked) {
      const sameMessage = calls.filter(
        ({ message }) => message === blocked.message,
      ).length;

      return { file, blocked, sameMessage };
    }
  }

  return null;
};

export const isRunning = (
  { lastMs }: Pick<SessionEvents, "lastMs">,
  now: Date,
) => lastMs !== null && now.getTime() - lastMs < RUNNING_WITHIN_MS;

export const groupByCall = (denies: Deny[]): Map<string, Deny[]> =>
  Map.groupBy(
    denies.filter(({ call }) => call !== null),
    ({ call }) => call ?? "",
  );

/** 막힌 호출이 그 파일에 없으면 `null`이다. */
export const afterBlock = ({
  call,
  denies,
  session,
  rowOf,
  denyOfCall,
  now,
}: {
  call: string;
  /** 그 호출을 막은 거절이다. */
  denies: Deny[];
  session: SessionEvents;
  rowOf: RowOf;
  denyOfCall: Map<string, Deny[]>;
  now: Date;
}): {
  next: { call: string } | { none: NoNextKey };
  results: SceneSourceResponse["results"];
} | null => {
  const found = findBlocked([session], call);
  if (found === null) return null;

  const next = findNext(session.events, found.blocked);
  const running = isRunning(session, now);

  return {
    next:
      next.kind === "call"
        ? { call: next.call }
        : { none: whyNoNext(next, running) },
    results: denies.map((deny) => ({
      ruleValue: deny.rule,
      ...nextOf(deny, next, { rowOf, denyOfCall, isRunning: running }),
    })),
  };
};

const countNth = (
  denies: Deny[],
  rowOf: RowOf,
  facts: SessionFacts,
): Map<Deny, number> => {
  const bySessionAndRule = Map.groupBy(
    denies
      .filter(({ session }) => session !== null)
      .toSorted((a, b) => a.atMs - b.atMs),
    (deny) => JSON.stringify([deny.session, ruleKeyOf(deny, rowOf)]),
  );

  return new Map(
    [...bySessionAndRule.values()].flatMap((own) =>
      [...Map.groupBy(own, (deny) => blockKeyOf(deny, facts)).values()].flatMap(
        (together, index) => together.map((deny) => [deny, index + 1] as const),
      ),
    ),
  );
};

const countNexts = (
  newestFirst: DeniedScene[],
  facts: SessionFacts,
): NextCounts => {
  const blocks = Map.groupBy(
    newestFirst.filter(({ scene }) => !scene.test),
    ({ deny }) => blockKeyOf(deny, facts),
  );
  const nexts = [...blocks.values()].map(
    (together): NextKey =>
      together
        .map(({ scene }) => scene.next)
        .find((next) => next !== "running") ?? "running",
  );

  return [...Map.groupBy(nexts, (next) => next)]
    .map(([next, same]) => ({ next, blocked: same.length }))
    .sort((a, b) => NEXT_ORDER.indexOf(a.next) - NEXT_ORDER.indexOf(b.next));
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
  /** 세션 파일과 서브에이전트의 파일마다 하나다. 읽지 못한 파일은 빠진다. */
  sessions: Map<string, SessionEvents[]>;
  facts: SessionFacts;
  /** 거절 기록 전체에서 부른 번호로 찾는다. */
  denyOfCall: Map<string, Deny[]>;
  now: Date;
}): { scenes: Scene[]; nextCounts: NextCounts } => {
  const blockedTogether = Map.groupBy(denies, (deny) =>
    blockKeyOf(deny, facts),
  );
  const nths = countNth(denies, rowOf, facts);

  const newestFirst = denies
    .toSorted((a, b) => b.atMs - a.atMs)
    .map((deny): DeniedScene => {
      const files =
        deny.session === null ? [] : (sessions.get(deny.session) ?? []);
      const found = findBlocked(files, deny.call);
      const together = new Set(
        blockedTogether.get(blockKeyOf(deny, facts))?.map(({ call }) => call),
      ).size;

      const scene: Scene = {
        call: deny.call,
        at: deny.t,
        repo: deny.repo,
        branch: deny.branch,
        session: deny.session,
        project: null,
        work: null,
        tool: deny.tool,
        targetName: null,
        guessed: false,
        ruleValue: deny.rule,
        pattern: patternOf(deny, rowOf),
        together,
        alongside: found ? found.sameMessage - together : null,
        nth: nths.get(deny) ?? null,
        ...(found
          ? nextOf(deny, findNext(found.file.events, found.blocked), {
              rowOf,
              denyOfCall,
              isRunning: isRunning(found.file, now),
            })
          : only("no-record")),
        after: "unknown",
        test: factOf(deny, facts)?.test === true,
      };

      return { deny, scene };
    });

  return {
    scenes: newestFirst.map(({ scene }) => scene),
    nextCounts: countNexts(newestFirst, facts),
  };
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
