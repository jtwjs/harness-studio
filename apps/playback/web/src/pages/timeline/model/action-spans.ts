import type { DayAction } from "@/shared/api";

import { IDLE_LIMIT_MS } from "../config/timeline.ts";
import type { TimeSpan } from "../lib/time-scale.ts";
import { agentPairsOf } from "./agent-pairs.ts";

export type ActionSpan = {
  call: string;
  startMs: number;
  /** 결과가 아직이거나 사용자를 기다린 행동이면 `null`이다. */
  runEndMs: number | null;
  endMs: number;
};

const spanOf = (
  { call, startedAt, endedAt, waitedForUser }: DayAction,
  nextStartMs: number | undefined,
  nowMs: number,
): ActionSpan => {
  const startMs = Date.parse(startedAt);
  const resultMs = endedAt === null ? null : Date.parse(endedAt);
  const runEndMs = waitedForUser ? null : resultMs;
  const untilLimit = (ms: number) => Math.min(ms, startMs + IDLE_LIMIT_MS);

  const nextEndMs = nextStartMs === undefined ? null : untilLimit(nextStartMs);
  const ownEndMs =
    runEndMs ?? (resultMs === null ? null : untilLimit(resultMs));

  return {
    call,
    startMs,
    runEndMs,
    endMs:
      ownEndMs === null
        ? (nextEndMs ?? untilLimit(nowMs))
        : Math.max(ownEndMs, nextEndMs ?? ownEndMs),
  };
};

/** 가장 이른 처음과 가장 늦은 끝이다. 비어 있으면 `null`이다. */
export const outerSpan = (spans: TimeSpan[]): TimeSpan | null =>
  spans.length === 0
    ? null
    : {
        startMs: Math.min(...spans.map(({ startMs }) => startMs)),
        endMs: Math.max(...spans.map(({ endMs }) => endMs)),
      };

export const spanActions = (
  actions: DayAction[],
  nowMs: number,
): ActionSpan[] => {
  const nextStarts = new Map(
    agentPairsOf(actions).map(({ from, to }) => [
      from.call,
      Date.parse(to.startedAt),
    ]),
  );

  return actions.map((action) =>
    spanOf(action, nextStarts.get(action.call), nowMs),
  );
};
