import { dayAt, shortDay } from "@/entities/day";
import { formatViolationRate } from "@/entities/rule";
import type {
  Ratio,
  RuleDetailResponse,
  RuleRow,
  RulesResponse,
} from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

/** 분모가 이보다 작으면 비율 하나가 크게 흔들려 수를 그대로 쓴다. */
const LEAST_RATE_WHOLE = 5;

export const NOT_JUDGED = "판정 없음";
export const DRIFTED_BRANCHES = "어긋난 브랜치";

type JudgmentCounts = NonNullable<ReturnType<typeof judgmentCounts>>;

const STRENGTH_WORDS: Record<NonNullable<RuleRow["strength"]>, string> = {
  must: "필수",
  recommended: "권장",
};

export const strengthWord = ({ strength }: RuleRow): string | null =>
  strength && STRENGTH_WORDS[strength];

/** 판정이 없으면 `null`이다. */
export const judgmentCounts = ({ judgments }: Pick<RuleRow, "judgments">) =>
  judgments !== null && "violated" in judgments ? judgments : null;

export const judgedTotal = (counts: JudgmentCounts): number =>
  Object.values(counts).reduce((sum, count) => sum + count, 0);

const rateParts = ({ violationRate }: RuleRow) => {
  if (violationRate === null || "none" in violationRate) return null;

  const { part, whole } = violationRate;
  if (whole === 0) return null;

  return {
    percent:
      whole < LEAST_RATE_WHOLE ? null : formatViolationRate(violationRate),
    fraction: `${formatCount(part)}/${formatCount(whole)}`,
  };
};

/** 위반과 지킴의 판정이 없으면 `null`이다. */
export const violationRateWords = (row: RuleRow): string | null => {
  const rate = rateParts(row);

  return rate && (rate.percent ?? rate.fraction);
};

/** 위반과 지킴의 판정이 없으면 `null`이다. */
export const fullViolationRateWords = (row: RuleRow): string | null => {
  const rate = rateParts(row);
  if (rate === null) return null;

  return rate.percent === null
    ? rate.fraction
    : `${rate.percent} · ${rate.fraction}`;
};

/** 위반이나 지킴 판정이 있는 브랜치가 없으면 `null`이다. */
export const driftedBranches = ({ drifted }: RuleRow): Ratio | null =>
  drifted !== null && "whole" in drifted && drifted.whole === 0
    ? null
    : drifted;

/** 빠진 판정이 없거나 세지 못했으면 `null`이다. */
export const leftOutWords = ({
  leftOutOfDrift,
}: Pick<RuleDetailResponse, "leftOutOfDrift">): string | null =>
  leftOutOfDrift === null || leftOutOfDrift === 0
    ? null
    : `브랜치를 모르거나 기준 브랜치에서 한 판정 ${formatCount(leftOutOfDrift)}번은 빠져 있다`;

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
    : NOT_JUDGED;

export const strengthWords = ({
  must,
  recommended,
}: RulesResponse["judgments"]): string =>
  [
    { word: STRENGTH_WORDS.must, judgments: must },
    { word: STRENGTH_WORDS.recommended, judgments: recommended },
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
