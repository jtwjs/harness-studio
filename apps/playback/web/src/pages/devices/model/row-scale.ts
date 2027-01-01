import {
  type BarCounts,
  countStartedSlots,
  mostStacked,
  periodSlots,
  type SlotAxis,
  slotAxis,
  slotTicks,
} from "@/entities/day";
import type { RuleRow } from "@/shared/api";

import type { BarsOptions } from "./block-bars";

/** 한 줄의 그래프에 그릴 것이다. */
export type RowBars = {
  counts: BarCounts[];
  /** 바닥선 아래에 눈금을 둘 칸이다. */
  markedIndexes: number[];
};

type RowPlotSize = {
  height: number;
  /** 막대가 서는 바닥의 y(px)다. */
  floorY: number;
  /** 막대가 설 자리의 높이(px)다. */
  barY: number;
};

export interface RowScaleOptions extends BarsOptions {
  /** 그래프의 폭(px)이다. 재기 전이면 `null`이다. */
  width: number | null;
}

/** 표의 모든 줄이 같이 쓰는 눈금이다. */
export interface RowScale {
  size: RowPlotSize;
  axis: SlotAxis | null;
  /** 모든 줄의 칸 가운데 가장 많은 수다. */
  most: number;
  /** 이미 온 칸의 수다. */
  comeCount: number;
  ticks: ReturnType<typeof slotTicks>;
  barsOf: (row: RuleRow) => RowBars;
}

interface ScaledRows extends Pick<RowScale, "size" | "barsOf"> {
  /** 눈금의 가장 많은 수를 정할 줄이다. */
  rows: RuleRow[];
  /** 기록을 읽은 때다. */
  readAt: string;
}

export const rowScale = (
  { rows, readAt, size, barsOf }: ScaledRows,
  { days, day, slotMinutes, width }: RowScaleOptions,
): RowScale => {
  const slots = periodSlots(day, days, slotMinutes);

  return {
    size,
    axis: width === null ? null : slotAxis(width, slots.length),
    most: mostStacked(rows.flatMap((row) => barsOf(row).counts)),
    comeCount: countStartedSlots(slots, readAt),
    ticks: slotTicks(slots, days),
    barsOf,
  };
};
