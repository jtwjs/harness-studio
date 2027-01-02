import { slotAxis } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import {
  type ActivityBar,
  activityBars,
  type SlotTimes,
  spansOf,
} from "./activity-plot";
import { barWords } from "./activity-words";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
/** 세로선과 글을 몇 칸마다 두는지다. */
const TICK_SLOTS: Record<PeriodDays, number> = { 1: 6, 7: 24, 30: 7 };
const TOP_Y = 4;
const LEAST_BAR_Y = 2;

export const GRAPH_Y = 54;

export type CardPeriod = Omit<SlotTimes, "slotsPerBar"> & { days: PeriodDays };

export const graphSlots = (
  period: CardPeriod,
  counts: number[],
): ActivityBar[] => activityBars({ ...period, slotsPerBar: 1 }, counts);

const mostOf = (slots: ActivityBar[]): number =>
  Math.max(0, ...slots.map(({ total }) => total));

export const graphWords = (slots: ActivityBar[], days: PeriodDays) => ({
  every: days === 30 ? "날마다" : "시간마다",
  most: `가장 많은 ${days === 30 ? "날" : "때"} ${formatCount(mostOf(slots))}`,
});

export type GraphTick = {
  index: number;
  words: string;
  /** 요일이고 그날에 행동이 있다. */
  isActiveDay: boolean;
};

/** 끝에 남은 칸이 모자라 글이 그림 밖으로 나갈 자리에는 글을 두지 않는다. */
export const graphTicks = (
  slots: ActivityBar[],
  days: PeriodDays,
): GraphTick[] => {
  const step = TICK_SLOTS[days];

  return slots.flatMap((slot, index) => {
    if (index % step !== 0) return [];
    if (days === 7) {
      return [
        {
          index,
          words: WEEKDAYS[new Date(slot.startMs).getDay()] ?? "",
          isActiveDay: slots
            .slice(index, index + step)
            .some(({ total }) => total > 0),
        },
      ];
    }

    const hasRoom = index + step <= slots.length;

    return [
      { index, words: hasRoom ? barWords(slot, days) : "", isActiveDay: false },
    ];
  });
};

/** 막대의 자리(px)다. */
export const graphPlot = (slots: ActivityBar[], width: number) => {
  const { barX, leftOf } = slotAxis(width, slots.length);
  const most = mostOf(slots);

  return {
    leftOf,
    bars: slots.flatMap(({ total }, index) => {
      if (total === 0) return [];

      const height = Math.max(
        LEAST_BAR_Y,
        Math.round((total / most) * (GRAPH_Y - TOP_Y)),
      );

      return [
        { index, x: leftOf(index), y: GRAPH_Y - height, width: barX, height },
      ];
    }),
    ...spansOf(slots, width),
  };
};
