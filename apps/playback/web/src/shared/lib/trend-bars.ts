const ZERO_HEIGHT = 2;
const MIN_HEIGHT = 5;
const GAP = 1;

export type TrendBar = {
  /** `values`에서의 자리다. */
  index: number;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export const trendBars = (
  values: (number | null)[],
  { step, height }: { step: number; height: number },
): TrendBar[] => {
  const highest = Math.max(...values.map((value) => value ?? 0));

  return values.flatMap((value, index) => {
    if (value === null) return [];

    const isZero = value === 0;
    const barHeight = isZero
      ? ZERO_HEIGHT
      : Math.max(MIN_HEIGHT, Math.round((value / highest) * height));

    return {
      index,
      value,
      x: index * step,
      y: height - barHeight,
      width: isZero ? step : step - GAP,
      height: barHeight,
    };
  });
};
