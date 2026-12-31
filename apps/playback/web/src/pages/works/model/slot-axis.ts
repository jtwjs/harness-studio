import { dayAt, formatClock, type PeriodSlot, shortDay } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";

const GAP_X = 2;
const LEAST_BAR_X = 2;
const LEAST_COLUMN_X = 8;
const SLOTS_IN_TICK: Record<PeriodDays, number> = { 1: 6, 7: 24, 30: 5 };

/** 폭 `width`px에 칸 `count`개를 고르게 놓는다. */
export const slotAxis = (width: number, count: number) => {
  const slotX = width / count;
  const barX = Math.max(LEAST_BAR_X, Math.round(slotX) - GAP_X);
  const columnX = Math.max(LEAST_COLUMN_X, barX + GAP_X);
  const leftOf = (index: number) => Math.floor(index * slotX);

  return {
    barX,
    leftOf,
    /** 칸의 막대를 가운데에 두는 기둥이다. */
    columnOf: (index: number) => ({
      left: leftOf(index) + (barX - columnX) / 2,
      width: columnX,
    }),
    indexAt: (x: number) =>
      Math.min(Math.max(Math.floor(x / slotX), 0), count - 1),
  };
};

export const slotTicks = (slots: PeriodSlot[], days: PeriodDays) =>
  slots.flatMap(({ startMs }, index) =>
    index % SLOTS_IN_TICK[days] === 0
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
