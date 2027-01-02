import { formatCount } from "@/shared/lib/format-count";

/** 판정이 이보다 적으면 비율 대신 분수를 쓴다. */
const LEAST_JUDGED = 5;
/** 위반이 하나라도 있으면 이보다 크게 쓰지 않는다. */
const MOST_PERCENT_VIOLATED = 99;

type RateWords = {
  rate: string;
  /** `rate`가 이미 분수면 `null`이다. */
  counts: string | null;
};

export const rateWords = ({
  kept,
  violated,
}: {
  kept: number;
  violated: number;
}): RateWords => {
  const judged = kept + violated;
  if (judged < LEAST_JUDGED) return { rate: `${kept}/${judged}`, counts: null };

  const percent = Math.round((kept / judged) * 100);

  return {
    rate: `${violated > 0 ? Math.min(percent, MOST_PERCENT_VIOLATED) : percent}%`,
    counts: `${formatCount(kept)} / ${formatCount(judged)}`,
  };
};
