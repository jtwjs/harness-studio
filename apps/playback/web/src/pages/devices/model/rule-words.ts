import { dayAt, shortDay } from "@/entities/day";
import { formatViolationRate } from "@/entities/rule";
import type { Ratio, RuleRow, RulesResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

/** 분모가 이보다 작으면 비율 하나가 크게 흔들려 수를 그대로 쓴다. */
const LEAST_RATE_WHOLE = 5;

/** 위반과 지킴의 판정이 없으면 `null`이다. */
export const violationRateWords = ({
  violationRate,
}: RuleRow): string | null => {
  if (violationRate === null || "none" in violationRate) return null;

  const { part, whole } = violationRate;

  return whole > 0 && whole < LEAST_RATE_WHOLE
    ? `${formatCount(part)}/${formatCount(whole)}`
    : formatViolationRate(violationRate);
};

/** 위반이나 지킴 판정이 있는 작업이 없으면 `null`이다. */
export const driftedWorks = ({ drifted }: RuleRow): Ratio | null =>
  drifted !== null && "whole" in drifted && drifted.whole === 0
    ? null
    : drifted;

export const fileWords = ({ files: [first, ...others] }: RuleRow): string => {
  if (first === undefined) return "";

  return others.length === 0
    ? first
    : `${first} 외 ${formatCount(others.length)}`;
};

/** `isPast`는 고른 기간의 뒤에도 읽은 날이 있다는 뜻이다. */
export const notJudgedWords = (
  { judgedEver }: RuleRow,
  { isPast }: { isPast: boolean },
): string =>
  judgedEver !== null && "value" in judgedEver && judgedEver.value > 0
    ? `이 기간 · ${isPast ? "다른 때" : "전에"} ${formatCount(judgedEver.value)}번 판정했다`
    : "판정 없음";

/** 판정을 세지 못한 쪽은 뺀다. */
export const strengthWords = ({
  must,
  recommended,
}: RulesResponse["judgments"]): string =>
  [
    { word: "필수", judgments: must },
    { word: "권장", judgments: recommended },
  ]
    .flatMap(({ word, judgments }) =>
      "violated" in judgments
        ? [`${word} 위반 ${formatCount(judgments.violated)}`]
        : [],
    )
    .join(" · ");

/** 판정 기록이 없으면 `undefined`다. */
export const judgedSinceWords = ({
  violations,
}: RulesResponse["recordedFrom"]): string | undefined =>
  violations === null
    ? undefined
    : `판정 기록은 ${shortDay(dayAt(Date.parse(violations)))}부터`;
