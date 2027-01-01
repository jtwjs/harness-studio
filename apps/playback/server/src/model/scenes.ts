import type {
  NextCounts,
  NextKey,
  NoNextKey,
  Scene,
  SceneSourceResponse,
} from "../contract.ts";
import type { SessionEvent, SessionEvents } from "../sources/session-log.ts";
import { type HookBlockRecord, hookKeyOf } from "./blocks.ts";
import { blockKeyOf, type SessionFacts } from "./rows.ts";
import { RUNNING_WITHIN_MS } from "./status-words.ts";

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
/** 읽은 기록에 있는 행동 하나다. */
export type CallRecord = FollowUp &
  Pick<CallEvent, "tool" | "branch" | "targetName"> &
  Pick<Scene, "work"> & {
    project: string;
    /** 같은 메시지에서 낸 호출의 수다. 자기도 든다. */
    messageCalls: number;
  };
type BlocksOfCall = (call: string) => HookBlockRecord[];

type SceneNext = Pick<Scene, "next" | "nextPattern">;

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

export const isRunning = (
  { lastMs }: Pick<SessionEvents, "lastMs">,
  now: Date,
) => lastMs !== null && now.getTime() - lastMs < RUNNING_WITHIN_MS;

const createBlocksOfCall = (blocks: HookBlockRecord[]): BlocksOfCall => {
  const byCall = Map.groupBy(blocks, ({ call }) => call);

  return (call) => byCall.get(call) ?? [];
};

/** 이 행동을 막은 것이 없거나 행동이 그 파일에 없으면 `null`이다. */
export const afterBlock = ({
  call,
  blocks,
  session,
  now,
}: {
  call: string;
  /** 다음 행동도 막혔는지 보려고 받는 모든 막힘이다. */
  blocks: HookBlockRecord[];
  session: SessionEvents;
  now: Date;
}): {
  next: { call: string } | { none: NoNextKey };
  results: SceneSourceResponse["results"];
} | null => {
  const blocked = session.events.find(
    (event) => event.kind === "call" && event.call === call,
  );
  if (blocked?.kind !== "call") return null;

  const followUp: FollowUp = {
    next: findNext(session.events, blocked),
    isRunning: isRunning(session, now),
  };
  const { next } = followUp;
  const blocksOfCall = createBlocksOfCall(blocks);

  return {
    next:
      next.kind === "call"
        ? { call: next.call }
        : { none: whyNoNext(next, followUp.isRunning) },
    results: blocksOfCall(call).map((block) => ({
      ruleValue: block.deny?.rule ?? "",
      ...nextOf(block, followUp, blocksOfCall),
    })),
  };
};

const rowKeyOf = ({ kind, hook }: Pick<HookBlockRecord, "kind" | "hook">) =>
  JSON.stringify([kind, hook]);

/** 같은 훅이 그 세션에서 막은 차례다. 같이 막힌 것은 같은 번째다. */
const countNth = (
  blocks: HookBlockRecord[],
  facts: SessionFacts,
): Map<HookBlockRecord, number> => {
  const bySessionAndHook = Map.groupBy(
    blocks
      .filter(({ session }) => session !== null)
      .toSorted((a, b) => a.atMs - b.atMs),
    (block) => JSON.stringify([block.session, hookKeyOf(block)]),
  );

  return new Map(
    [...bySessionAndHook.values()].flatMap((own) =>
      [
        ...Map.groupBy(own, (block) => blockKeyOf(block, facts)).values(),
      ].flatMap((together, index) =>
        together.map((block) => [block, index + 1] as const),
      ),
    ),
  );
};

/** 목록의 한 줄에 같이 막힌 호출의 수를 내는 함수를 만든다. */
const createTogetherOf = (blocks: HookBlockRecord[], facts: SessionFacts) => {
  const byRow = new Map(
    [...Map.groupBy(blocks, rowKeyOf)].map(([row, own]) => [
      row,
      Map.groupBy(own, (block) => blockKeyOf(block, facts)),
    ]),
  );

  return (block: HookBlockRecord): number => {
    const byBlock = byRow.get(rowKeyOf(block));
    const together = byBlock?.get(blockKeyOf(block, facts)) ?? [];

    return new Set(together.map(({ call }) => call)).size;
  };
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
  const blocksOfCall = createBlocksOfCall(blocks);
  const nexts = counted
    .toSorted((a, b) => b.atMs - a.atMs)
    .map((line) => {
      const found = line.call === null ? null : followUpOf(line.call);

      return {
        line,
        next: found ? nextOf(line, found, blocksOfCall).next : "no-record",
      } as const;
    });
  const byRow = Map.groupBy(nexts, ({ line }) => rowKeyOf(line));

  return tallyNexts(
    [...byRow.values()].flatMap((own) => nextPerBlock(own, facts)),
  );
};

/** 거절 줄이 있으면 그 줄의 값이고, 없으면 행동에서 읽는다. */
const recordedValues = (
  { deny, atMs }: HookBlockRecord,
  found: CallRecord | null,
): Pick<Scene, "at" | "repo" | "branch" | "tool" | "ruleValue"> => {
  if (deny !== null) {
    const { t, repo, branch, tool, rule } = deny;

    return { at: t, repo, branch, tool, ruleValue: rule };
  }

  return {
    at: new Date(atMs).toISOString(),
    repo: found?.project ?? "",
    branch: found?.branch ?? null,
    tool: found?.tool ?? null,
    ruleValue: "",
  };
};

/** 새것부터다. */
export const buildScenes = ({
  counted,
  blocks,
  facts,
  callOf,
}: {
  /** 목록의 줄에 센 막힘이다. `blocks`에도 들어 있다. */
  counted: HookBlockRecord[];
  /** 고른 기간 밖의 것까지 이은 모든 막힘이다. */
  blocks: HookBlockRecord[];
  facts: SessionFacts;
  /** 막힌 행동을 읽지 못했으면 `null`이다. */
  callOf: (call: string) => CallRecord | null;
}): Scene[] => {
  const nths = countNth(blocks, facts);
  const togetherOf = createTogetherOf(blocks, facts);
  const blocksOfCall = createBlocksOfCall(blocks);

  return counted
    .toSorted((a, b) => b.atMs - a.atMs)
    .map((block): Scene => {
      const { call, session, guessed } = block;
      const found = call === null ? null : callOf(call);
      const together = togetherOf(block);

      return {
        call,
        session,
        guessed,
        ...recordedValues(block, found),
        project: found?.project ?? null,
        work: found?.work ?? null,
        targetName: found?.targetName ?? null,
        pattern: patternOf(block),
        together,
        alongside: found ? found.messageCalls - together : null,
        nth: nths.get(block) ?? null,
        ...(found ? nextOf(block, found, blocksOfCall) : only("no-record")),
        after: "unknown",
      };
    });
};

/** 한 메시지에서 다른 상세가 같이 막히면 상세마다 한 번이다. */
export const patternCounts = ({
  blocks,
  facts,
}: {
  blocks: HookBlockRecord[];
  facts: SessionFacts;
}): { pattern: string; blocked: number }[] =>
  [...Map.groupBy(blocks, patternOf)]
    .map(([pattern, same]) => ({
      pattern,
      blocked: new Set(same.map((block) => blockKeyOf(block, facts))).size,
    }))
    .sort((a, b) => b.blocked - a.blocked || (a.pattern < b.pattern ? -1 : 1));
