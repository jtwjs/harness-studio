import {
  comeSlots,
  type PeriodSlot,
  periodSlots,
  type SlotAxis,
  slotAxis,
  slotTicks,
} from "@/entities/day";
import type { PeriodDays, RuleRow, RulesResponse } from "@/shared/api";

import { type BlockBar, blockBars, type SlotMinutes } from "./block-bars";

interface HookScaleOptions {
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  slotMinutes: SlotMinutes;
  /** 그래프의 폭(px)이다. 재기 전이면 `null`이다. */
  width: number | null;
}

/** 표의 모든 줄이 같이 쓰는 눈금이다. */
export interface HookScale {
  axis: SlotAxis | null;
  /** 모든 줄의 칸 가운데 가장 많은 수다. */
  most: number;
  /** 이미 온 칸의 수다. */
  comeCount: number;
  ticks: ReturnType<typeof slotTicks>;
  barsOf: (row: RuleRow) => BlockBar[];
}

export const hookScale = (
  { rows, recordedFrom, measured }: RulesResponse,
  { days, day, slotMinutes, width }: HookScaleOptions,
): HookScale => {
  const slots: PeriodSlot[] = periodSlots(day, days, slotMinutes);
  const barsOf = (row: RuleRow) =>
    blockBars({ rows: [row], recordedFrom }, { days, day, slotMinutes });

  return {
    axis: width === null ? null : slotAxis(width, slots.length),
    most: Math.max(
      0,
      ...rows
        .filter(({ kind }) => kind === "hook")
        .flatMap((row) => barsOf(row).map(({ blocks }) => blocks ?? 0)),
    ),
    comeCount: comeSlots(slots, measured.readAt),
    ticks: slotTicks(slots, days),
    barsOf,
  };
};
