export const MINUTE_MS = 60_000;

export type TimeSpan = { startMs: number; endMs: number };
export type TimeFold = TimeSpan & { startX: number };

export type TimeScale = {
  toX: (ms: number) => number;
  toMs: (x: number) => number;
  folds: TimeFold[];
  startMs: number;
  endMs: number;
  widthX: number;
};

interface DayScaleOptions {
  spans: TimeSpan[];
  foldAfterMs: number;
  /** 접은 틈 하나의 폭이다. `foldAfterMs`의 폭이 더 좁으면 그 폭으로 그린다. */
  foldX: number;
}

const longGaps = (sortedSpans: TimeSpan[], foldAfterMs: number) => {
  let reachedMs = sortedSpans[0]?.startMs ?? 0;

  return sortedSpans.flatMap(({ startMs, endMs }) => {
    const gap = { startMs: reachedMs, endMs: startMs };
    reachedMs = Math.max(reachedMs, endMs);

    return gap.endMs - gap.startMs > foldAfterMs ? [gap] : [];
  });
};

export const createDayScale = ({
  spans,
  foldAfterMs,
  foldX,
}: DayScaleOptions): ((minuteX: number) => TimeScale) => {
  const sortedSpans = spans.toSorted(
    (one, other) => one.startMs - other.startMs,
  );
  const firstMs = sortedSpans[0]?.startMs ?? 0;
  const lastMs = spans.reduce(
    (last, { endMs }) => Math.max(last, endMs),
    firstMs,
  );
  const gaps = longGaps(sortedSpans, foldAfterMs);

  return (minuteX) => {
    const msX = minuteX / MINUTE_MS;
    const foldedX = Math.min(foldX, foldAfterMs * msX);

    let foldedMs = 0;
    const folds = gaps.map((gap, index) => {
      const startX = (gap.startMs - firstMs - foldedMs) * msX + index * foldedX;
      foldedMs += gap.endMs - gap.startMs;

      return { ...gap, startX };
    });

    const toX = (ms: number) => {
      const fold = folds.findLast(({ startMs }) => startMs <= ms);
      if (!fold) return (ms - firstMs) * msX;

      const { startMs, endMs, startX } = fold;

      return ms < endMs
        ? startX + ((ms - startMs) / (endMs - startMs)) * foldedX
        : startX + foldedX + (ms - endMs) * msX;
    };

    const toMs = (x: number) => {
      const fold = folds.findLast(({ startX }) => startX <= x);
      if (!fold) return firstMs + x / msX;

      const { startMs, endMs, startX } = fold;
      const insideX = x - startX;

      return insideX < foldedX
        ? startMs + (insideX / foldedX) * (endMs - startMs)
        : endMs + (insideX - foldedX) / msX;
    };

    return {
      toX,
      toMs,
      folds,
      startMs: firstMs,
      endMs: lastMs,
      widthX: toX(lastMs),
    };
  };
};
