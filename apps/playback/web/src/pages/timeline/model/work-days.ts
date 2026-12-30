import type { WorkStagesResponse } from "@/shared/api";

import type { TimeSpan } from "../lib/time-scale.ts";

/** 고른 작업이 이어지는 앞이나 뒤의 날이다. */
export type NextDay = {
  side: "before" | "after";
  day: string;
  /** 앞의 날이면 그날의 끝이고, 뒤의 날이면 그날의 처음이다. */
  atMs: number;
};

export type WorkDays = {
  days: string[];
  /** 첫 날의 처음부터 마지막 날의 끝까지다. */
  span: TimeSpan;
  nextDays: NextDay[];
};

/** `day`에서 본 것이다. 작업이 하루뿐이면 `null`이다. */
export const spreadWork = (
  { days }: WorkStagesResponse,
  day: string,
): WorkDays | null => {
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last || first === last) return null;

  const before = days.findLast((own) => own.day < day);
  const after = days.find((own) => own.day > day);

  return {
    days: days.map((own) => own.day),
    span: {
      startMs: Date.parse(first.startedAt),
      endMs: Date.parse(last.endedAt),
    },
    nextDays: [
      ...(before
        ? [
            {
              side: "before" as const,
              day: before.day,
              atMs: Date.parse(before.endedAt),
            },
          ]
        : []),
      ...(after
        ? [
            {
              side: "after" as const,
              day: after.day,
              atMs: Date.parse(after.startedAt),
            },
          ]
        : []),
    ],
  };
};
