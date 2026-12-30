import type { DayResponse } from "@/shared/api";

import type { TimeSpan } from "../lib/time-scale.ts";
import type { BoardAction } from "./day-board.ts";

export type DayWork = {
  key: string;
  name: string;
  /** 첫 네모의 처음과 마지막 네모의 끝이다. 그날의 행동이 없으면 `null`이다. */
  span: TimeSpan | null;
  isDrifted: boolean;
  isSession: boolean;
  isRunning: boolean;
};

const spanOf = (actions: BoardAction[]): TimeSpan | null =>
  actions.length === 0
    ? null
    : {
        startMs: Math.min(...actions.map(({ span }) => span.startMs)),
        endMs: Math.max(...actions.map(({ span }) => span.endMs)),
      };

export const listWorks = (
  works: DayResponse["works"],
  actions: BoardAction[],
): DayWork[] => {
  const actionsOf = Map.groupBy(actions, ({ action }) => action.work);

  return works.map(({ key, name, drifted, kind, running }) => ({
    key,
    name,
    span: spanOf(actionsOf.get(key) ?? []),
    isDrifted: drifted,
    isSession: kind === "session",
    isRunning: running,
  }));
};
