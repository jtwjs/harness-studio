type Parts = { part: number; whole: number };

const formatPercent = ({ part, whole }: Parts, digits: number) =>
  whole === 0 ? null : `${((part / whole) * 100).toFixed(digits)}%`;

export const formatViolationRate = (ratio: Parts) => formatPercent(ratio, 0);

export const formatBlockedRate = (ratio: Parts) => formatPercent(ratio, 1);
