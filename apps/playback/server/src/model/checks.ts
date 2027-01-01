import type { Check, DayAction } from "../contract.ts";
import type { GateLine, HookOutcome } from "../sources/hook-log.ts";
import { type SessionEvent, SHELL_TOOL } from "../sources/session-log.ts";
import { isIn, type Range } from "./range.ts";
import { type AgentFile, firstBy, resultsByCall } from "./range-records.ts";

type ShellRun = {
  call: string;
  startedMs: number;
  /** 끝을 모르면 아직 도는 것으로 보고 `Infinity`다. */
  endedMs: number;
  background: boolean;
};

/** 훅 기록의 때는 초까지만 적혀, 게이트가 부른 행동보다 이르게 보일 수 있다. */
const CLOCK_SLACK_MS = 1000;

/** 모르는 결과를 통과로 보이지 않게, 게이트가 쓰지 않는 결과도 오류로 본다. */
const CHECK_OUTCOMES: Record<HookOutcome, Check["outcome"]> = {
  passed: "passed",
  blocked: "blocked",
  skipped: "skipped",
  asked: "error",
  noticed: "error",
  unseen: "error",
};

/** 부른 때의 차례다. */
const shellRunsIn = (events: SessionEvent[]): ShellRun[] => {
  const results = resultsByCall([{ events }]);
  const backgroundEnds = firstBy(
    events.filter((event) => event.kind === "background-end"),
    ({ call }) => call,
  );

  return events
    .filter((event) => event.kind === "call")
    .filter(({ tool }) => tool === SHELL_TOOL)
    .map(({ call, atMs }) => {
      const result = results.get(call);
      const background = result?.background === true;
      const end = background ? backgroundEnds.get(call) : result;

      return {
        call,
        startedMs: atMs,
        endedMs: end?.atMs ?? Infinity,
        background,
      };
    })
    .toSorted((a, b) => a.startedMs - b.startedMs);
};

/** 파일을 못 읽은 세션도 든다. */
const shellRunsBySession = (files: AgentFile[]): Map<string, ShellRun[]> =>
  new Map(
    [...Map.groupBy(files, ({ session }) => session)].map(
      ([session, sessionFiles]) => [
        session,
        shellRunsIn(sessionFiles.flatMap(({ events }) => events ?? [])),
      ],
    ),
  );

const findCaller = (runs: ShellRun[], gateMs: number): string | null => {
  const running = runs.filter(
    ({ startedMs, endedMs }) =>
      startedMs <= gateMs + CLOCK_SLACK_MS && endedMs >= gateMs,
  );
  const caller =
    running.find(({ background }) => !background) ?? running.at(-1);

  return caller?.call ?? null;
};

/** `files`는 겹친 행동을 줄이기 전의 것이다. 줄인 것은 행동의 세션이 바뀌어 있을 수 있다. */
export const linkChecks = ({
  gateLines,
  files,
  range,
  actions,
}: {
  gateLines: GateLine[];
  files: AgentFile[];
  range: Range;
  /** 그 범위의 행동이다. */
  actions: Pick<DayAction, "call">[];
}): Check[] => {
  const runsOf = shellRunsBySession(files);
  const callsInRange = new Set(actions.map(({ call }) => call));

  return gateLines
    .toSorted((a, b) => a.startedMs - b.startedMs)
    .flatMap(({ name, outcome, reason, startedMs, session }): Check[] => {
      const runs = session === null ? undefined : runsOf.get(session);
      if (runs === undefined) return [];
      const call = findCaller(runs, startedMs);
      const belongs =
        call === null
          ? isIn(range, { atMs: startedMs })
          : callsInRange.has(call);

      return belongs
        ? [
            {
              source: "gate",
              name,
              outcome: CHECK_OUTCOMES[outcome],
              reason,
              at: new Date(startedMs).toISOString(),
              call,
            },
          ]
        : [];
    });
};
