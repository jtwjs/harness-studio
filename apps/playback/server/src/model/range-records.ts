import type { DayAction, DayResponse, PeriodWork } from "../contract.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny, Judgment } from "../sources/rule-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import {
  type BlockedResult,
  type BlockSources,
  gatherBlocks,
  type HookBlockRecord,
  hookKeyOf,
} from "./blocks.ts";
import { findViolations, placeJudgments } from "./day-violations.ts";
import { isIn, type Range } from "./range.ts";
import { onePerVerdict } from "./rule-rows.ts";
import {
  type CallRecord,
  findNext,
  type FollowUp,
  isRunning,
} from "./scenes.ts";
import { RUNNING_WITHIN_MS } from "./status-words.ts";
import { createCountedBranchOf, groupWorks } from "./works.ts";

type CallEvent = Extract<SessionEvent, { kind: "call" }>;
type ResultEvent = Extract<SessionEvent, { kind: "result" }>;

export type AgentFile = {
  session: string;
  /** 본 에이전트면 세션 번호다. */
  agent: string;
  /** 그 파일의 모든 행동에 싣는다. */
  delegated: DayAction["delegated"];
  /** 파일의 줄 차례다. 읽지 못한 파일은 `null`이다. */
  events: SessionEvent[] | null;
};
type ReadFile = AgentFile & { events: SessionEvent[]; lastMs: number };
/** `lastMs`는 `lastMsOf`로 잰다. */
type OwnerFile = Pick<ReadFile, "delegated" | "lastMs">;

/** 단계는 범위 앞의 행동에서 이어받아 여기서 붙이지 않는다. */
type RangeAction = Omit<DayAction, "stage" | "stageSource">;
type LinkedAction = Pick<DayAction, "call" | "work" | "blocks" | "nextCall">;

type OwnedCall = Pick<AgentFile, "session" | "agent" | "delegated"> &
  Pick<CallEvent, "call" | "branch" | "atMs"> & {
    event: CallEvent;
    file: ReadFile;
  };
/** `key`가 같으면 같은 훅이 막은 것이다. */
type Blocker = { hook: string; key: string };

const ASKING_TOOL = "AskUserQuestion";

const isoOf = (ms: number) => new Date(ms).toISOString();

/** `lastDay`로 끝나는 `days`일이다. */
export const periodRangeOf = (lastDay: string, days: number): Range => {
  const last = new Date(`${lastDay}T00:00:00`);
  const from = new Date(last);
  from.setDate(from.getDate() - days + 1);
  const to = new Date(last);
  to.setDate(to.getDate() + 1);

  return { fromMs: from.getTime(), toMs: to.getTime() };
};

export const dayRangeOf = (day: string): Range => periodRangeOf(day, 1);

export const firstBy = <Item>(items: Item[], keyOf: (item: Item) => string) =>
  new Map(
    [...Map.groupBy(items, keyOf)].flatMap(([key, [first]]) =>
      first === undefined ? [] : [[key, first] as const],
    ),
  );

const callsIn = ({ events }: ReadFile) =>
  events.filter((event) => event.kind === "call");

export const lastMsOf = (events: Pick<SessionEvent, "kind" | "atMs">[]) =>
  events
    .filter(({ kind }) => kind !== "background-end")
    .reduce((latest, { atMs }) => Math.max(latest, atMs), -Infinity);

/** 겹친 줄을 고를 차례다. 본 에이전트의 파일이 먼저고, 그다음은 더 늦게까지 이어진 파일이다. */
const orderFiles = <File extends OwnerFile>(files: File[]): File[] =>
  files.toSorted(
    (a, b) =>
      Number(a.delegated !== null) - Number(b.delegated !== null) ||
      b.lastMs - a.lastMs,
  );

/**
 * `calls`는 겹친 부른 번호를 하나로 줄인 것이고 때의 차례다.
 * `callsOf`는 파일의 줄 차례로 낸다.
 */
export const gatherOwnCalls = <
  File extends OwnerFile,
  Call extends Pick<CallEvent, "call" | "atMs">,
>(
  files: File[],
  callsOf: (file: File) => Call[],
  hookLines: HookLine[],
) => {
  const readFiles = orderFiles(files);
  const calls = [
    ...firstBy(readFiles.flatMap(callsOf), ({ call }) => call).values(),
  ].sort((a, b) => a.atMs - b.atMs);
  const known = new Set(calls.map(({ call }) => call));
  const ownLines = hookLines.filter(
    ({ call }) => call !== null && known.has(call),
  );
  const trackOfCall = new Map(
    ownLines.flatMap(({ call, track }) =>
      call === null || track === null ? [] : [[call, track] as const],
    ),
  );

  return { readFiles, calls, ownLines, trackOfCall };
};

const withLastMs = (file: AgentFile): ReadFile[] => {
  const { events } = file;

  return events === null ? [] : [{ ...file, events, lastMs: lastMsOf(events) }];
};

const ownedCallsIn = (file: ReadFile): OwnedCall[] =>
  callsIn(file).map((event) => ({
    call: event.call,
    session: file.session,
    agent: file.agent,
    delegated: file.delegated,
    branch: event.branch,
    atMs: event.atMs,
    event,
    file,
  }));

export const gatherCalls = (files: AgentFile[], hookLines: HookLine[]) =>
  gatherOwnCalls(files.flatMap(withLastMs), ownedCallsIn, hookLines);

export const resultsByCall = (
  files: Pick<ReadFile, "events">[],
): Map<string, ResultEvent> =>
  firstBy(
    files.flatMap(({ events }) =>
      events.filter((event) => event.kind === "result"),
    ),
    ({ call }) => call,
  );

const blockedResultsIn = (files: AgentFile[]): BlockedResult[] =>
  files.flatMap(({ session, events }) =>
    (events ?? []).flatMap((event) =>
      event.kind === "result" && event.blockedBy !== null
        ? [
            {
              session,
              call: event.call,
              atMs: event.atMs,
              blockedBy: event.blockedBy,
            },
          ]
        : [],
    ),
  );

export const blockersIn = (blocks: HookBlockRecord[]) => {
  const blocksByCall = Map.groupBy(
    blocks.filter(({ kind }) => kind !== "hook-outside"),
    ({ call }) => call,
  );

  return (call: string): Blocker[] =>
    (blocksByCall.get(call) ?? []).map((block) => ({
      hook: block.hook,
      key: hookKeyOf(block),
    }));
};

type BlockersOf = ReturnType<typeof blockersIn>;

export const createBlockersOf = (sources: BlockSources): BlockersOf =>
  blockersIn(gatherBlocks(sources));

export type BlockLink = {
  message: CallEvent["message"];
  blocks: (Blocker & { again: boolean })[];
} & FollowUp;

const nextCallOf = ({ next }: Pick<BlockLink, "next">) =>
  next.kind === "call" ? next.call : null;

const followUpOf = ({ event, file }: OwnedCall, now: Date): FollowUp => ({
  next: findNext(file.events, event),
  isRunning: isRunning(file, now),
});

type PlacedCalls = {
  project: string;
  read: {
    calls: OwnedCall[];
    actions: Pick<DayAction, "call" | "work">[];
    works: Pick<PeriodWork, "key" | "name" | "track">[];
  };
};

const createWorkOf = ({ actions, works }: PlacedCalls["read"]) => {
  const keyOf = new Map(actions.map(({ call, work }) => [call, work]));
  const workOfKey = new Map(
    works.map(({ key, name, track }) => [key, { key, name, track }]),
  );

  return (call: string) => workOfKey.get(keyOf.get(call) ?? "") ?? null;
};

/** 읽은 기록에 없는 행동이면 `null`이다. 범위 밖의 행동은 작업이 `null`이다. */
export const createCallReader = (
  ranges: PlacedCalls[],
  now: Date,
): ((call: string) => CallRecord | null) => {
  const placedOf = new Map(
    ranges.flatMap(({ project, read }) => {
      const workOf = createWorkOf(read);

      return read.calls.map(
        (own) => [own.call, { own, project, workOf }] as const,
      );
    }),
  );

  return (call) => {
    const placed = placedOf.get(call);
    if (placed === undefined) return null;
    const { own, project, workOf } = placed;
    const { event, file } = own;

    return {
      ...followUpOf(own, now),
      tool: event.tool,
      branch: event.branch,
      targetName: event.targetName,
      messageCalls: callsIn(file).filter(
        ({ message }) => message === event.message,
      ).length,
      project,
      work: workOf(call),
    };
  };
};

const linkBlocks = (
  calls: OwnedCall[],
  blockersOf: BlockersOf,
  now: Date,
): Map<string, BlockLink> => {
  const blocked = calls.flatMap((own) => {
    const { call, event } = own;
    const blockers = blockersOf(call);
    if (blockers.length === 0) return [];

    return [
      {
        call,
        message: event.message,
        blockers,
        ...followUpOf(own, now),
      },
    ];
  });
  const againKeys = new Set(
    blocked.flatMap(({ blockers, next }) =>
      blockers.map(({ key }) => JSON.stringify([nextCallOf({ next }), key])),
    ),
  );

  return new Map(
    blocked.map(({ call, blockers, ...link }) => [
      call,
      {
        ...link,
        blocks: blockers.map((blocker) => ({
          ...blocker,
          again: againKeys.has(JSON.stringify([call, blocker.key])),
        })),
      },
    ]),
  );
};

const blockValues = (
  link: BlockLink | undefined,
): Pick<DayAction, "blocks" | "nextCall"> =>
  link === undefined
    ? { blocks: [], nextCall: null }
    : {
        blocks: link.blocks.map(({ hook, again }) => ({ hook, again })),
        nextCall: nextCallOf(link),
      };

const madeBy = (
  { tried }: CallEvent,
  result: ResultEvent | undefined,
): DayAction["made"] =>
  result === undefined || result.failed
    ? []
    : [...new Set([...tried, ...result.recorded])];

/** 세션 기록만 보고 아는 값이다. */
const recordedValues = (
  { call, agent, delegated, event }: OwnedCall,
  result: ResultEvent | undefined,
) => ({
  call,
  agent,
  delegated,
  message: event.message,
  startedAt: isoOf(event.atMs),
  endedAt: result === undefined ? null : isoOf(result.atMs),
  failed: result?.failed === true,
  waitedForUser: result?.userDecided === true || event.tool === ASKING_TOOL,
  tool: event.tool,
  targetName: event.targetName,
  made: madeBy(event, result),
});

/** 앞뒤 행동의 작업이 모두 범위에 없으면 붙일 줄이 없어 뺀다. */
const instructionsIn = (
  files: ReadFile[],
  range: Range,
  workInRange: (call: string) => string | null,
): DayResponse["instructions"] => {
  const typed = files
    .filter(({ delegated }) => delegated === null)
    .flatMap(({ events }) =>
      events.flatMap((event, index) =>
        event.kind === "user" && isIn(range, event)
          ? [{ atMs: event.atMs, events, index }]
          : [],
      ),
    );

  return [...firstBy(typed, ({ atMs }) => String(atMs)).values()]
    .sort((a, b) => a.atMs - b.atMs)
    .flatMap(({ atMs, events, index }) => {
      const next = events
        .slice(index + 1)
        .find((event) => event.kind === "call");
      const previous = events
        .slice(0, index)
        .findLast((event) => event.kind === "call");
      const work =
        (next && workInRange(next.call)) ??
        (previous && workInRange(previous.call));

      return work ? [{ work, at: isoOf(atMs) }] : [];
    });
};

/** 범위 안에서 일한 세션의 못 읽은 기록마다 그것을 적을 작업이다. */
const worksOfUnread = (
  files: AgentFile[],
  readFiles: ReadFile[],
  range: Range,
  workInRange: (call: string) => string | null,
): string[] => {
  const rangeCalls = readFiles
    .flatMap((file) =>
      callsIn(file).map(({ call, atMs }) => ({
        call,
        atMs,
        session: file.session,
      })),
    )
    .filter((call) => isIn(range, call))
    .sort((a, b) => a.atMs - b.atMs);
  const firstOfSession = firstBy(rangeCalls, ({ session }) => session);

  return files
    .filter(({ events }) => events === null)
    .flatMap(({ session, delegated }) => {
      const first = firstOfSession.get(session);
      if (first === undefined) return [];
      const by = delegated?.by ?? null;

      return (
        (by === null ? null : workInRange(by)) ?? workInRange(first.call) ?? []
      );
    });
};

/** 범위 밖의 행동도 본다. */
const findWorkStates = (
  calls: OwnedCall[],
  results: Map<string, ResultEvent>,
  workOf: Map<string, string>,
  now: Date,
) => {
  const placed = calls.flatMap((own) => {
    const work = workOf.get(own.call);

    return work === undefined ? [] : [{ ...own, work }];
  });
  const byWork = [...Map.groupBy(placed, ({ work }) => work)];
  const mergedKeys = new Set(
    placed
      .filter(({ call, event }) =>
        madeBy(event, results.get(call)).includes("merge"),
      )
      .map(({ work }) => work),
  );
  const isRecent = (own: OwnedCall[]) => {
    const lastMs = own.reduce(
      (latest, { call, atMs }) =>
        Math.max(latest, atMs, results.get(call)?.atMs ?? atMs),
      -Infinity,
    );

    return now.getTime() - lastMs < RUNNING_WITHIN_MS;
  };
  const runningKeys = new Set(
    byWork
      .filter(([key, own]) => !mergedKeys.has(key) && isRecent(own))
      .map(([key]) => key),
  );

  return { mergedKeys, runningKeys };
};

/** 범위 안에서 훅에 또 막혔거나 규칙을 어긴 작업이다. 게이트의 막음은 보지 않는다. */
const findDrifted = (
  actions: RangeAction[],
  violations: DayResponse["violations"],
) =>
  new Set([
    ...actions
      .filter(({ blocks }) => blocks.some(({ again }) => again))
      .map(({ work }) => work),
    ...violations.flatMap(({ work }) => (work === null ? [] : [work])),
  ]);

export type RangeRecords = {
  range: Range;
  files: AgentFile[];
  denies: Deny[];
  hookLines: HookLine[];
  /** 트랙에서 이름으로 간다. */
  titles: Map<string, string>;
  baseBranches: string[];
  /** 이 프로젝트의 판정만 받는다. */
  judgments: Judgment[];
  now: Date;
};

/** `calls` · `ownLines` · `workOf`는 범위 밖의 행동까지 본 것이다. */
const placeRange = ({
  range,
  files,
  hookLines,
  titles,
  baseBranches,
  judgments,
}: Omit<RangeRecords, "denies" | "now">) => {
  const { readFiles, calls, ownLines, trackOfCall } = gatherCalls(
    files,
    hookLines,
  );
  const { workOf, workOfBranch, works } = groupWorks({
    calls,
    trackOfCall,
    titles,
    baseBranches,
    day: range,
  });

  return {
    readFiles,
    calls,
    ownLines,
    workOf,
    works,
    judgedRange: {
      judgments: onePerVerdict(judgments).filter((line) => isIn(range, line)),
      calls,
      workOf,
      workOfBranch,
      dayKeys: new Set(works.map(({ key }) => key)),
    },
  };
};

const linkRange = (
  {
    calls,
    ownLines,
    workOf,
    works,
    judgedRange,
  }: ReturnType<typeof placeRange>,
  {
    range,
    blockersOf,
    baseBranches,
    judgments,
    now,
  }: Pick<RangeRecords, "range" | "baseBranches" | "judgments" | "now"> & {
    blockersOf: BlockersOf;
  },
) => {
  const blockLinks = linkBlocks(calls, blockersOf, now);
  const actions = calls
    .filter((call) => isIn(range, call))
    .flatMap(({ call }): LinkedAction[] => {
      const work = workOf.get(call);

      return work === undefined
        ? []
        : [{ call, work, ...blockValues(blockLinks.get(call)) }];
    });
  const countedBranchOf = createCountedBranchOf({
    known: new Set([...calls, ...judgments].map(({ branch }) => branch)),
    baseBranches,
  });

  return {
    calls,
    ownLines,
    blockLinks,
    actions,
    works,
    judged: placeJudgments(judgedRange).map((placed) => ({
      ...placed,
      branch: countedBranchOf(placed.judgment),
    })),
  };
};

/** `calls` · `ownLines` · `blockLinks`는 범위 밖의 행동까지 본 것이고, 나머지는 범위 안의 것이다. */
export const readLinkedRange = (
  records: Omit<RangeRecords, "denies"> & { blockersOf: BlockersOf },
) => linkRange(placeRange(records), records);

/**
 * `mergedKeys` · `runningKeys`도 범위 밖의 행동까지 본 것이다.
 * `unread`는 못 읽은 기록마다 그것을 적을 작업이다.
 */
export const readRange = (records: RangeRecords) => {
  const { range, files, denies, hookLines, now } = records;
  const placed = placeRange(records);
  const linked = linkRange(placed, {
    ...records,
    blockersOf: createBlockersOf({
      denies,
      hookLines,
      results: blockedResultsIn(files),
    }),
  });
  const { readFiles, calls, workOf, judgedRange } = placed;

  const results = resultsByCall(readFiles);
  const ownOf = new Map(calls.map((own) => [own.call, own]));
  const actions = linked.actions.flatMap((action): RangeAction[] => {
    const own = ownOf.get(action.call);

    return own === undefined
      ? []
      : [{ ...recordedValues(own, results.get(own.call)), ...action }];
  });
  const workInRange = (call: string) => {
    const work = workOf.get(call);

    return work !== undefined && judgedRange.dayKeys.has(work) ? work : null;
  };
  const violations = findViolations(judgedRange);

  return {
    ...linked,
    actions,
    instructions: instructionsIn(readFiles, range, workInRange),
    unread: worksOfUnread(files, readFiles, range, workInRange),
    violations,
    driftedKeys: findDrifted(actions, violations),
    ...findWorkStates(calls, results, workOf, now),
  };
};
