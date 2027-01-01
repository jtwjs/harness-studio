import {
  type BarCounts,
  countInSlots,
  DEVICE_WORDS,
  NO_COUNT_WORDS,
  type PeriodSlot,
  periodSlots,
  slotWords,
} from "@/entities/day";
import type { PeriodDays, RulesResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

/** 막대 하나의 길이(분)다. */
export type SlotMinutes = 60 | 120 | 240 | 1440;

export const SLOT_WORDS: Record<SlotMinutes, string> = {
  60: "한 시간에 막대 하나",
  120: "두 시간에 막대 하나",
  240: "네 시간에 막대 하나",
  1440: "하루에 막대 하나",
};

/** 위 카드의 그래프의 크기(px)다. 바닥 위에서 막대가 쓰지 않는 자리에 가장 많은 수를 적는다. */
export const CARD_PLOT_SIZE = { height: 102, floorY: 84, barY: 68 };

const WEEK_MINUTES = 7 * 24 * 60;
const WEEK_SLOTS: SlotMinutes[] = [60, 120, 240];
/** 막대의 자리가 이보다 좁으면 막대가 이웃과 붙는다. */
const LEAST_SLOT_X = 3;

/** `plotX`는 표의 그래프의 폭(px)이다. 7일은 막대가 이웃과 떨어지는 가장 짧은 길이다. */
export const slotMinutesOf = (days: PeriodDays, plotX: number): SlotMinutes => {
  if (days === 1) return 60;
  if (days === 30) return 1440;

  return (
    WEEK_SLOTS.find(
      (minutes) => plotX / (WEEK_MINUTES / minutes) >= LEAST_SLOT_X,
    ) ?? 240
  );
};

export type BlockBar = PeriodSlot & {
  /** 막음이 없고 막음 기록이 시작되기 전이면 `null`이다. */
  blocks: number | null;
};

export interface BarsOptions {
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  slotMinutes: SlotMinutes;
}

/** 모든 훅 줄의 막음을 더해 칸마다 센다. */
export const blockBars = (
  { rows, recordedFrom }: Pick<RulesResponse, "rows" | "recordedFrom">,
  { days, day, slotMinutes }: BarsOptions,
): BlockBar[] => {
  const slots = periodSlots(day, days, slotMinutes);
  const counts = countInSlots(
    slots,
    rows.flatMap(({ kind, blockedAt }) => (kind === "rule" ? [] : blockedAt)),
  );
  const fromMs =
    recordedFrom.blocks === null ? Infinity : Date.parse(recordedFrom.blocks);

  return slots.map((slot, index) => {
    const blocks = counts[index] ?? 0;

    return {
      ...slot,
      blocks: blocks > 0 || fromMs < slot.endMs ? blocks : null,
    };
  });
};

export const stackBlocks = ({ blocks }: BlockBar): BarCounts =>
  blocks === null ? null : { hook: blocks };

/** 수가 가장 많은 칸 가운데 가장 앞의 것이다. 모두 0이면 없다. */
export const mostCounted = (counts: number[]) => {
  const most = Math.max(0, ...counts);

  return most === 0
    ? undefined
    : {
        index: counts.indexOf(most),
        words: formatCount(most),
      };
};

export const blockBarWords = (bar: BlockBar, days: PeriodDays): string => {
  const words =
    bar.blocks === null
      ? NO_COUNT_WORDS["no-record"]
      : `${DEVICE_WORDS.hook} ${formatCount(bar.blocks)}`;

  return `${slotWords(bar, days)} ${words}`;
};
