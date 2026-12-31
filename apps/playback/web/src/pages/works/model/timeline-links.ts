import { dayAt } from "@/entities/day";
import type { PeriodWork } from "@/shared/api";

import type { DetailLine } from "./detail-lines.ts";

type LinkedWork = Pick<PeriodWork, "key" | "calledDays">;

export const workLink = ({ key, calledDays }: LinkedWork) => ({
  day: calledDays.at(-1),
  work: key,
});

/** 타임라인은 작업을 행동을 부른 날에만 놓는다. 그 밖의 날의 판정에는 작업을 싣지 않는다. */
export const lineLink = (line: DetailLine, { key, calledDays }: LinkedWork) => {
  const day = dayAt(line.atMs);
  if (line.kind === "run") return { day, work: key, action: line.call };

  return {
    day,
    work: calledDays.includes(day) ? key : undefined,
    at: line.atMs,
  };
};
