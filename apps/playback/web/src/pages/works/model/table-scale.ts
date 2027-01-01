import {
  countStartedSlots,
  mostStacked,
  periodSlots,
  type SlotAxis,
  slotAxis,
} from "@/entities/day";
import type { PeriodResponse } from "@/shared/api";

import { deviceBars, stackCounts } from "./period-bars.ts";

type Records = Parameters<typeof deviceBars>[1][number];

/** 표의 모든 줄이 같이 쓰는 눈금이다. */
export interface TableScale {
  /** 폭을 재기 전이면 `null`이다. */
  axis: SlotAxis | null;
  most: number;
  comeCount: number;
  barsOf: (records: Records) => ReturnType<typeof deviceBars>;
}

export const tableScale = (
  { days, lastDay, works, base, recordedFrom, measured }: PeriodResponse,
  width: number | null,
): TableScale => {
  const slots = periodSlots(lastDay, days);
  const barsOf = (records: Records) =>
    deviceBars(slots, [records], recordedFrom);

  return {
    axis: width === null ? null : slotAxis(width, slots.length),
    most: Math.max(
      ...[...works, base].map((row) =>
        mostStacked(barsOf(row).map(stackCounts)),
      ),
    ),
    comeCount: countStartedSlots(slots, measured.readAt),
    barsOf,
  };
};
