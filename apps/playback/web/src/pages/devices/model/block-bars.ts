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
export type SlotMinutes = 60 | 120 | 1440;

export const SLOT_WORDS: Record<SlotMinutes, string> = {
  60: "한 시간에 막대 하나",
  120: "두 시간에 막대 하나",
  1440: "하루에 막대 하나",
};

/** 7일을 한 시간씩 나누면 좁은 자리에서는 막대가 이웃과 붙는다. */
export const slotMinutesOf = (
  days: PeriodDays,
  { isNarrow }: { isNarrow: boolean },
): SlotMinutes => {
  if (days === 30) return 1440;

  return days === 7 && isNarrow ? 120 : 60;
};

export type BlockBar = PeriodSlot & {
  /** 막음 기록이 시작되기 전이면 `null`이다. */
  blocks: number | null;
};

interface BlockBarsOptions {
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  slotMinutes: SlotMinutes;
}

/** 모든 훅 줄의 막음을 더해 칸마다 센다. */
export const blockBars = (
  { rows, recordedFrom }: Pick<RulesResponse, "rows" | "recordedFrom">,
  { days, day, slotMinutes }: BlockBarsOptions,
): BlockBar[] => {
  const slots = periodSlots(day, days, slotMinutes);
  const counts = countInSlots(
    slots,
    rows.flatMap(({ kind, blockedAt }) => (kind === "rule" ? [] : blockedAt)),
  );
  const fromMs =
    recordedFrom.blocks === null ? Infinity : Date.parse(recordedFrom.blocks);

  return slots.map((slot, index) => ({
    ...slot,
    blocks: fromMs < slot.endMs ? (counts[index] ?? 0) : null,
  }));
};

export const stackBlocks = ({ blocks }: BlockBar): BarCounts =>
  blocks === null ? null : { hook: blocks };

/** 막음이 가장 많은 칸 가운데 가장 앞의 것이다. 막음이 없으면 없다. */
export const mostBlocked = (bars: BlockBar[]) => {
  const most = Math.max(0, ...bars.map(({ blocks }) => blocks ?? 0));

  return most === 0
    ? undefined
    : {
        index: bars.findIndex(({ blocks }) => blocks === most),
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
