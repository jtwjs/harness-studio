import { periodSlots } from "@/entities/day";
import type { PeriodResponse } from "@/shared/api";

import { deviceBars, mostOf } from "./period-bars.ts";
import { comeSlots, type SlotAxis, slotAxis } from "./slot-axis.ts";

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
    most: Math.max(...[...works, base].map((row) => mostOf(barsOf(row)))),
    comeCount: comeSlots(slots, measured.readAt),
    barsOf,
  };
};
