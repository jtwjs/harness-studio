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

import type { BarsOptions } from "./block-bars";

export type ViolationBar = PeriodSlot & {
  /** `judged`에는 위반인 판정도 든다. 판정이 없고 판정 기록이 시작되기 전이면 `null`이다. */
  counts: { violated: number; judged: number } | null;
};

/** 모든 글 규칙 줄의 위반과 판정을 더해 칸마다 센다. */
export const violationBars = (
  { rows, recordedFrom }: Pick<RulesResponse, "rows" | "recordedFrom">,
  { days, day, slotMinutes }: BarsOptions,
): ViolationBar[] => {
  const slots = periodSlots(day, days, slotMinutes);
  const violations = countInSlots(
    slots,
    rows.flatMap(({ violatedAt }) => violatedAt),
  );
  const judgments = countInSlots(
    slots,
    rows.flatMap(({ judgedAt }) => judgedAt),
  );
  const fromMs =
    recordedFrom.violations === null
      ? Infinity
      : Date.parse(recordedFrom.violations);

  return slots.map((slot, index) => {
    const violated = violations[index] ?? 0;
    const judged = judgments[index] ?? 0;

    return {
      ...slot,
      counts: judged > 0 || fromMs < slot.endMs ? { violated, judged } : null,
    };
  });
};

export const stackViolations = ({ counts }: ViolationBar): BarCounts =>
  counts && { rule: counts.violated };

export const isJudged = ({ counts }: ViolationBar): boolean =>
  counts !== null && counts.judged > 0;

export const violationBarWords = (
  bar: ViolationBar,
  days: PeriodDays,
): string => {
  const words =
    bar.counts === null
      ? NO_COUNT_WORDS["no-record"]
      : `${DEVICE_WORDS.rule} ${formatCount(bar.counts.violated)} · 판정 ${formatCount(bar.counts.judged)}`;

  return `${slotWords(bar, days)} ${words}`;
};
