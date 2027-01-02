import { formatCount } from "@/shared/lib/format-count";

/** 판정이 이보다 적으면 비율 대신 분수를 쓴다. */
const LEAST_JUDGED = 5;

interface RateWords {
  rate: string;
  /** `rate`가 이미 분수면 `null`이다. */
  counts: string | null;
}

export const rateWords = ({
  kept,
  violated,
}: {
  kept: number;
  violated: number;
}): RateWords => {
  const judged = kept + violated;
  if (judged < LEAST_JUDGED) return { rate: `${kept}/${judged}`, counts: null };

  return {
    rate: `${((kept / judged) * 100).toFixed(0)}%`,
    counts: `${formatCount(kept)} / ${formatCount(judged)}`,
  };
};
