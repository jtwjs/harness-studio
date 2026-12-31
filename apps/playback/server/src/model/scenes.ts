import type {
  NextCounts,
  NextKey,
  NoNextKey,
  Scene,
  SceneSourceResponse,
} from "../contract.ts";
import type { Deny } from "../sources/rule-log.ts";
import type { SessionEvent, SessionEvents } from "../sources/session-log.ts";
import { type HookBlockRecord, hookKeyOf } from "./blocks.ts";
import { blockKeyOf, factOf, type SessionFacts, splitTests } from "./rows.ts";
import { RUNNING_WITHIN_MS } from "./status-words.ts";

/** 거절 줄이 드는 목록의 줄이다. 훅을 모르면 빈 글자다. */
type RowOf = (deny: Deny) => string | null;

type CallEvent = Extract<SessionEvent, { kind: "call" }>;
export type FoundNext =
  | { kind: "nothing" }
  | { kind: "user" }
  | { kind: "call"; call: string; failed: boolean | null };

/** 막힌 행동 뒤에 일어난 일이다. */
export type FollowUp = {
  next: FoundNext;
  /** 막힌 행동이 든 파일이 아직 도는 중인지다. */
  isRunning: boolean;
};
type BlocksOfCall = (call: string) => HookBlockRecord[];

type SceneNext = Pick<Scene, "next" | "nextPattern">;
type DeniedScene = { deny: Deny; scene: Scene };

const NEXT_ORDER = [
  "blocked-again",
  "blocked-other",
  "success",
  "failure",
  "user-interrupted",
  "none",
  "running",
  "no-record",
] as const satisfies NextKey[];

const patternOf = ({
  hook,
  deny,
}: Pick<HookBlockRecord, "hook" | "deny">): string => {
  if (deny === null) return "";
  const { rule } = deny;
  if (rule.includes("/")) return rule.slice(rule.indexOf("/") + 1);

  return rule === hook ? "" : rule;
};

const kindOfRow = (row: string | null) => {
  if (row === null) return "hook-outside";

  return row === "" ? "hook-unknown" : "hook";
};

const blockOf = (deny: Deny, rowOf: RowOf): HookBlockRecord => {
  const row = rowOf(deny);

  return {
    kind: kindOfRow(row),
    hook: row ?? "",
    call: deny.call,
    session: deny.session,
    atMs: deny.atMs,
    deny,
    guessed: false,
  };
};

const callsIn = (events: SessionEvent[]) =>
  events.filter((event) => event.kind === "call");

const resultOf = (events: SessionEvent[], call: string) =>
  events.find((event) => event.kind === "result" && event.call === call);

/** 막힌 호출과 같은 메시지의 호출은 거절을 보기 전에 낸 것이라 건너뛴다. */
export const findNext = (
  events: SessionEvent[],
  blocked: CallEvent,
): FoundNext => {
  const start = resultOf(events, blocked.call) ?? blocked;
  const later = events.slice(events.indexOf(start) + 1);
  const next = later.find(
    (event) =>
      event.kind === "user" ||
      (event.kind === "call" && event.message !== blocked.message),
  );

  if (next === undefined) return { kind: "nothing" };
  if (next.kind !== "call") return { kind: "user" };
  const result = resultOf(later, next.call);

  return {
    kind: "call",
    call: next.call,
    failed: result?.kind === "result" ? result.failed : null,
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
  block: HookBlockRecord,
  { next, isRunning }: FollowUp,
  blocksOfCall: BlocksOfCall,
): SceneNext => {
  const nextBlocks = next.kind === "call" ? blocksOfCall(next.call) : [];
  const again = nextBlocks.find(
    (other) => hookKeyOf(other) === hookKeyOf(block),
  );
  if (again) return { next: "blocked-again", nextPattern: patternOf(again) };

  return only(endAfter(next, { isBlocked: nextBlocks.length > 0, isRunning }));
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

const createBlocksOfCall =
  (denyOfCall: Map<string, Deny[]>, rowOf: RowOf): BlocksOfCall =>
  (call) =>
    (denyOfCall.get(call) ?? []).map((deny) => blockOf(deny, rowOf));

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
  const blocksOfCall = createBlocksOfCall(denyOfCall, rowOf);

  return {
    next:
      next.kind === "call"
        ? { call: next.call }
        : { none: whyNoNext(next, running) },
    results: denies.map((deny) => ({
      ruleValue: deny.rule,
      ...nextOf(
        blockOf(deny, rowOf),
        { next, isRunning: running },
        blocksOfCall,
      ),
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
    (deny) => JSON.stringify([deny.session, hookKeyOf(blockOf(deny, rowOf))]),
  );

  return new Map(
    [...bySessionAndRule.values()].flatMap((own) =>
      [...Map.groupBy(own, (deny) => blockKeyOf(deny, facts)).values()].flatMap(
        (together, index) => together.map((deny) => [deny, index + 1] as const),
      ),
    ),
  );
};

/** 같이 막힌 것은 하나다. 새것부터 받는다. */
const nextPerBlock = <Line extends Pick<HookBlockRecord, "session" | "call">>(
  newestFirst: { line: Line; next: NextKey }[],
  facts: SessionFacts,
): NextKey[] =>
  [
    ...Map.groupBy(newestFirst, ({ line }) => blockKeyOf(line, facts)).values(),
  ].map(
    (together) =>
      together.map(({ next }) => next).find((next) => next !== "running") ??
      "running",
  );

const tallyNexts = (nexts: NextKey[]): NextCounts =>
  [...Map.groupBy(nexts, (next) => next)]
    .map(([next, same]) => ({ next, blocked: same.length }))
    .sort((a, b) => NEXT_ORDER.indexOf(a.next) - NEXT_ORDER.indexOf(b.next));

/** 훅마다 센 수를 더한 것이다. 한 행동을 훅 둘이 막았으면 둘 다 센다. */
export const countNexts = ({
  counted,
  blocks,
  followUpOf,
  facts,
}: {
  counted: HookBlockRecord[];
  /** 다음 행동도 막혔는지 보려고 받는 모든 막힘이다. */
  blocks: HookBlockRecord[];
  /** 막힌 행동을 읽지 못했으면 `null`이다. */
  followUpOf: (call: string) => FollowUp | null;
  facts: SessionFacts;
}): NextCounts => {
  const byCall = Map.groupBy(blocks, ({ call }) => call);
  const blocksOfCall: BlocksOfCall = (call) => byCall.get(call) ?? [];
  const nexts = counted
    .toSorted((a, b) => b.atMs - a.atMs)
    .map((line) => {
      const found = line.call === null ? null : followUpOf(line.call);

      return {
        line,
        next: found ? nextOf(line, found, blocksOfCall).next : "no-record",
      } as const;
    });
  const byRow = Map.groupBy(nexts, ({ line: { kind, hook } }) =>
    JSON.stringify([kind, hook]),
  );

  return tallyNexts(
    [...byRow.values()].flatMap((own) => nextPerBlock(own, facts)),
  );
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
  const blocksOfCall = createBlocksOfCall(denyOfCall, rowOf);

  const newestFirst = denies
    .toSorted((a, b) => b.atMs - a.atMs)
    .map((deny): DeniedScene => {
      const block = blockOf(deny, rowOf);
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
        pattern: patternOf(block),
        together,
        alongside: found ? found.sameMessage - together : null,
        nth: nths.get(deny) ?? null,
        ...(found
          ? nextOf(
              block,
              {
                next: findNext(found.file.events, found.blocked),
                isRunning: isRunning(found.file, now),
              },
              blocksOfCall,
            )
          : only("no-record")),
        after: "unknown",
        test: factOf(deny, facts)?.test === true,
      };

      return { deny, scene };
    });

  return {
    scenes: newestFirst.map(({ scene }) => scene),
    nextCounts: tallyNexts(
      nextPerBlock(
        newestFirst
          .filter(({ scene }) => !scene.test)
          .map(({ deny, scene }) => ({ line: deny, next: scene.next })),
        facts,
      ),
    ),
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
      patternOf(blockOf(deny, rowOf)),
    ),
  ]
    .map(([pattern, same]) => ({
      pattern,
      blocked: new Set(same.map((deny) => blockKeyOf(deny, facts))).size,
    }))
    .sort((a, b) => b.blocked - a.blocked || (a.pattern < b.pattern ? -1 : 1));
