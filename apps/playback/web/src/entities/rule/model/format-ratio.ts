type Parts = { part: number; whole: number };

const formatPercent = ({ part, whole }: Parts, digits: number) =>
  whole === 0 ? null : `${((part / whole) * 100).toFixed(digits)}%`;

/** 나눌 수가 0이면 `null`이다. */
export const formatViolationRate = (ratio: Parts) => formatPercent(ratio, 0);

/** 나눌 수가 0이면 `null`이다. */
export const formatBlockedRate = (ratio: Parts) => formatPercent(ratio, 1);
