import type { DayAction, DayResponse, DayWork } from "../contract.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny, Judgment } from "../sources/rule-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import { stageActions } from "./action-stages.ts";
import { findViolations } from "./day-violations.ts";
import { createHookOf } from "./hook-rows.ts";
import { onePerVerdict } from "./rule-rows.ts";
import { findNext, ruleKeyOf } from "./scenes.ts";
import { RUNNING_WITHIN_MS } from "./status-words.ts";
import { groupWorks } from "./works.ts";

type CallEvent = Extract<SessionEvent, { kind: "call" }>;
type ResultEvent = Extract<SessionEvent, { kind: "result" }>;

type AgentFile = {
  session: string;
  /** 본 에이전트면 세션 번호다. */
  agent: string;
  /** 그 파일의 모든 행동에 싣는다. */
  delegated: DayAction["delegated"];
  /** 파일의 줄 차례다. 읽지 못한 파일은 `null`이다. */
  events: SessionEvent[] | null;
};
type ReadFile = AgentFile & { events: SessionEvent[] };

type OwnedCall = Pick<AgentFile, "session" | "agent" | "delegated"> &
  Pick<CallEvent, "call" | "branch" | "atMs"> & {
    event: CallEvent;
    file: ReadFile;
  };
/** `key`가 같으면 같은 훅이 막은 것이다. */
type Blocker = { hook: string; key: string };
type Range = { fromMs: number; toMs: number };

const ASKING_TOOL = "AskUserQuestion";

const isoOf = (ms: number) => new Date(ms).toISOString();

export const dayRangeOf = (day: string): Range => {
  const from = new Date(`${day}T00:00:00`);
  const to = new Date(from);
  to.setDate(to.getDate() + 1);

  return { fromMs: from.getTime(), toMs: to.getTime() };
};

const isIn = ({ fromMs, toMs }: Range, { atMs }: { atMs: number }) =>
  atMs >= fromMs && atMs < toMs;

/** 처음 나온 차례를 지킨다. */
const firstBy = <Item>(items: Item[], keyOf: (item: Item) => string) =>
  new Map(
    [...Map.groupBy(items, keyOf)].flatMap(([key, [first]]) =>
      first === undefined ? [] : [[key, first] as const],
    ),
  );

const callsIn = ({ events }: ReadFile) =>
  events.filter((event) => event.kind === "call");

const lastMsOf = ({ events }: ReadFile) =>
  events.reduce((latest, { atMs }) => Math.max(latest, atMs), -Infinity);

/** 겹친 줄을 고를 차례다. 본 에이전트의 파일이 먼저고, 그다음은 더 늦게까지 이어진 파일이다. */
const orderFiles = (files: AgentFile[]): ReadFile[] =>
  files
    .flatMap((file) => {
      if (file.events === null) return [];
      const read = { ...file, events: file.events };

      return [{ read, lastMs: lastMsOf(read) }];
    })
    .sort(
      (a, b) =>
        Number(a.read.delegated !== null) - Number(b.read.delegated !== null) ||
        b.lastMs - a.lastMs,
    )
    .map(({ read }) => read);

/** 때의 차례다. */
const ownCalls = (files: ReadFile[]): OwnedCall[] => {
  const all = files.flatMap((file) =>
    callsIn(file).map((event) => ({
      call: event.call,
      session: file.session,
      agent: file.agent,
      delegated: file.delegated,
      branch: event.branch,
      atMs: event.atMs,
      event,
      file,
    })),
  );

  return [...firstBy(all, ({ call }) => call).values()].sort(
    (a, b) => a.atMs - b.atMs,
  );
};

/** `calls`는 겹친 부른 번호를 하나로 줄인 것이고 때의 차례다. */
export const gatherCalls = (files: AgentFile[], hookLines: HookLine[]) => {
  const readFiles = orderFiles(files);
  const calls = ownCalls(readFiles);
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

const resultsByCall = (files: ReadFile[]): Map<string, ResultEvent> =>
  firstBy(
    files.flatMap(({ events }) =>
      events.filter((event) => event.kind === "result"),
    ),
    ({ call }) => call,
  );

export const createBlockersOf = (denies: Deny[], hookLines: HookLine[]) => {
  const hookOf = createHookOf({ denies, hookLines });
  const deniesByCall = Map.groupBy(denies, ({ call }) => call);
  const blockedLines = Map.groupBy(
    hookLines.filter(({ outcome }) => outcome === "blocked"),
    ({ call }) => call,
  );

  const allOf = (call: string): Blocker[] => {
    const own = deniesByCall.get(call);
    if (own === undefined) {
      return (blockedLines.get(call) ?? []).map(({ hook }) => ({
        hook,
        key: JSON.stringify([hook]),
      }));
    }

    return own.flatMap((deny) => {
      const hook = hookOf(deny);

      return hook === null ? [] : [{ hook, key: ruleKeyOf(deny, hookOf) }];
    });
  };

  return (call: string): Blocker[] => {
    const seen = new Set<string>();

    return allOf(call).filter(({ key }) => {
      const isFirst = !seen.has(key);
      seen.add(key);

      return isFirst;
    });
  };
};

type Blocked = { blocks: DayAction["blocks"]; nextCall: string | null };

const followBlocks = (
  calls: OwnedCall[],
  blockersOf: (call: string) => Blocker[],
): Map<string, Blocked> => {
  const blocked = calls.flatMap(({ call, event, file }) => {
    const blockers = blockersOf(call);
    if (blockers.length === 0) return [];
    const next = findNext(file.events, event);

    return [
      { call, blockers, nextCall: next.kind === "call" ? next.call : null },
    ];
  });
  const againKeys = new Set(
    blocked.flatMap(({ blockers, nextCall }) =>
      nextCall === null
        ? []
        : blockers.map(({ key }) => JSON.stringify([nextCall, key])),
    ),
  );

  return new Map(
    blocked.map(({ call, blockers, nextCall }) => [
      call,
      {
        blocks: blockers.map(({ hook, key }) => ({
          hook,
          again: againKeys.has(JSON.stringify([call, key])),
        })),
        nextCall,
      },
    ]),
  );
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

/** 앞뒤 행동의 작업이 모두 그날에 없으면 붙일 줄이 없어 뺀다. */
const instructionsIn = (
  files: ReadFile[],
  range: Range,
  dayWorkOf: (call: string) => string | null,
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
        (next && dayWorkOf(next.call)) ??
        (previous && dayWorkOf(previous.call));

      return work ? [{ work, at: isoOf(atMs) }] : [];
    });
};

/** 그날 일한 세션의 못 읽은 기록마다 그것을 적을 작업이다. */
const worksOfUnread = (
  files: AgentFile[],
  readFiles: ReadFile[],
  range: Range,
  dayWorkOf: (call: string) => string | null,
): string[] => {
  const dayCalls = readFiles
    .flatMap((file) =>
      callsIn(file).map(({ call, atMs }) => ({
        call,
        atMs,
        session: file.session,
      })),
    )
    .filter((call) => isIn(range, call))
    .sort((a, b) => a.atMs - b.atMs);
  const firstOfSession = firstBy(dayCalls, ({ session }) => session);

  return files
    .filter(({ events }) => events === null)
    .flatMap(({ session, delegated }) => {
      const first = firstOfSession.get(session);
      if (first === undefined) return [];
      const by = delegated?.by ?? null;

      return (
        (by === null ? null : dayWorkOf(by)) ?? dayWorkOf(first.call) ?? []
      );
    });
};

/** 고른 날이 아닌 날의 행동도 본다. */
const runningWorks = (
  calls: OwnedCall[],
  results: Map<string, ResultEvent>,
  workOf: Map<string, string>,
  now: Date,
): Set<string | undefined> => {
  const byWork = Map.groupBy(calls, ({ call }) => workOf.get(call));
  const isRunning = (own: OwnedCall[]) => {
    const lastMs = own.reduce(
      (latest, { call, atMs }) =>
        Math.max(latest, atMs, results.get(call)?.atMs ?? atMs),
      -Infinity,
    );
    const isMerged = own.some(({ call, event }) =>
      madeBy(event, results.get(call)).includes("merge"),
    );

    return !isMerged && now.getTime() - lastMs < RUNNING_WITHIN_MS;
  };

  return new Set(
    [...byWork].filter(([, own]) => isRunning(own)).map(([key]) => key),
  );
};

/**
 * 어긋난 작업인지는 그날 훅에 또 막힌 것과 그날의 규칙 위반으로 정한다. 게이트의 막음은 보지 않는다.
 */
export const buildDay = ({
  project,
  day,
  files,
  denies,
  hookLines,
  titles,
  baseBranches,
  judgments,
  now,
}: {
  project: string;
  /** `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다. */
  day: string;
  files: AgentFile[];
  denies: Deny[];
  hookLines: HookLine[];
  /** 트랙에서 이름으로 간다. */
  titles: Map<string, string>;
  baseBranches: string[];
  /** 이 프로젝트의 판정만 받는다. */
  judgments: Judgment[];
  now: Date;
}): Omit<DayResponse, "measured"> => {
  const range = dayRangeOf(day);
  const { readFiles, calls, ownLines, trackOfCall } = gatherCalls(
    files,
    hookLines,
  );
  const results = resultsByCall(readFiles);

  const { workOf, workOfBranch, works } = groupWorks({
    calls,
    trackOfCall,
    titles,
    baseBranches,
    day: range,
  });
  const stages = stageActions({ calls, hookLines: ownLines });
  const blocked = followBlocks(calls, createBlockersOf(denies, hookLines));

  const actions = calls
    .filter((call) => isIn(range, call))
    .flatMap((own): DayAction[] => {
      const work = workOf.get(own.call);
      const staged = stages.get(own.call);
      if (work === undefined || staged === undefined) return [];

      return [
        {
          ...recordedValues(own, results.get(own.call)),
          work,
          ...staged,
          ...(blocked.get(own.call) ?? { blocks: [], nextCall: null }),
        },
      ];
    });

  const dayKeys = new Set(works.map(({ key }) => key));
  const dayWorkOf = (call: string) => {
    const work = workOf.get(call);

    return work !== undefined && dayKeys.has(work) ? work : null;
  };
  const unread = worksOfUnread(files, readFiles, range, dayWorkOf);
  const violations = findViolations({
    judgments: onePerVerdict(judgments).filter((line) => isIn(range, line)),
    calls,
    workOf,
    workOfBranch,
    dayKeys,
  });
  const driftedKeys = new Set([
    ...actions
      .filter(({ blocks }) => blocks.some(({ again }) => again))
      .map(({ work }) => work),
    ...violations.map(({ work }) => work),
  ]);
  const runningKeys = runningWorks(calls, results, workOf, now);
  const dayCalls = new Set(actions.map(({ call }) => call));

  return {
    project,
    day,
    hasStageRecord: ownLines.some(
      ({ call, stage }) =>
        call !== null && stage !== null && dayCalls.has(call),
    ),
    works: works.map((work): DayWork => ({
      ...work,
      drifted: driftedKeys.has(work.key),
      unreadAgentFiles: unread.filter((key) => key === work.key).length,
      running: runningKeys.has(work.key),
    })),
    actions,
    instructions: instructionsIn(readFiles, range, dayWorkOf),
    unreadAgentFiles: unread.length,
    violations,
  };
};
