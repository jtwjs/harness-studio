import {
  DEVICE_WORDS,
  dayAt,
  formatClock,
  formatMoment,
  type PeriodSlot,
  shortDay,
  UNKNOWN_WORK_WORD,
} from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

import { DEVICES, NO_RECORD } from "../config/devices.ts";
import { hasNoRecord, type PeriodBar } from "./period-bars.ts";

export const SLOT_WORDS: Record<PeriodDays, string> = {
  1: "30분에 막대 하나",
  7: "한 시간에 막대 하나",
  30: "하루에 막대 하나",
};

export const rangeWords = (
  { startMs, endMs }: PeriodSlot,
  days: PeriodDays,
): string => {
  if (days === 30) return shortDay(dayAt(startMs));

  const start = days === 1 ? formatClock(startMs) : formatMoment(startMs);

  return `${start} – ${formatClock(endMs)}`;
};

export const unknownWorkWords = (count: number): string =>
  `${UNKNOWN_WORK_WORD} ${formatCount(count)}`;

export const barWords = (bar: PeriodBar, days: PeriodDays): string => {
  const range = rangeWords(bar, days);
  if (hasNoRecord(bar)) return `${range} ${NO_RECORD}`;

  const counts = DEVICES.map((device) => {
    const count = bar[device];

    return `${DEVICE_WORDS[device]} ${count === null ? NO_RECORD : formatCount(count)}`;
  });
  const unknown =
    bar.unknownWork > 0 ? [unknownWorkWords(bar.unknownWork)] : [];

  return [range, ...counts, ...unknown].join(" ");
};
