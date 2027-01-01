import type { PeriodDays } from "@/shared/api";
import { shortDay } from "./calendar-day.ts";
import { dayAt, formatClock } from "./format-time.ts";
import type { PeriodSlot } from "./period.ts";

/** 막대와 이웃한 것 사이의 틈(px)이다. */
export const GAP_X = 2;
const LEAST_BAR_X = 2;
const LEAST_COLUMN_X = 8;
const TICKS: Record<PeriodDays, number> = { 1: 8, 7: 7, 30: 6 };

export type SlotAxis = ReturnType<typeof slotAxis>;

/** 폭 `width`px에 칸 `count`개를 고르게 놓는다. */
export const slotAxis = (width: number, count: number) => {
  const slotX = width / count;
  const barX = Math.max(LEAST_BAR_X, Math.round(slotX) - GAP_X);
  const columnX = Math.max(LEAST_COLUMN_X, barX + GAP_X);
  const leftOf = (index: number) => Math.floor(index * slotX);

  return {
    width,
    barX,
    leftOf,
    /** 칸의 막대를 가운데에 두는 기둥이다. */
    columnOf: (index: number) => ({
      left: leftOf(index) + (barX - columnX) / 2,
      width: columnX,
    }),
    /** 처음 칸부터 끝 칸까지의 막대를 `GAP_X`만큼 띄워 두르는 틀이다. */
    frameOf: (first: number, last: number) => {
      const left = Math.max(leftOf(first) - GAP_X, 0);
      const right = Math.min(leftOf(last) + barX + GAP_X, width);

      return { left, width: right - left };
    },
    indexAt: (x: number) =>
      Math.min(Math.max(Math.floor(x / slotX), 0), count - 1),
  };
};

/** 이미 온 칸의 수다. */
export const comeSlots = (slots: PeriodSlot[], readAt: string): number =>
  slots.filter(({ startMs }) => startMs <= Date.parse(readAt)).length;

/** 일한 때에 걸친 처음과 끝의 칸이다. 기간 밖으로 나간 때는 기간의 끝에서 자른다. */
export const slotsOfWork = (
  slots: PeriodSlot[],
  { startedAt, endedAt }: { startedAt: string; endedAt: string },
) => {
  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(endedAt);
  const first = Math.max(
    slots.findIndex((slot) => startMs < slot.endMs),
    0,
  );
  const last = slots.findLastIndex((slot) => slot.startMs < endMs);

  return { first, last: Math.max(first, last) };
};

export const slotTicks = (slots: PeriodSlot[], days: PeriodDays) =>
  slots.flatMap(({ startMs }, index) =>
    index % (slots.length / TICKS[days]) === 0
      ? [
          {
            index,
            words:
              days === 1
                ? formatClock(startMs).slice(0, 2)
                : shortDay(dayAt(startMs)),
          },
        ]
      : [],
  );
