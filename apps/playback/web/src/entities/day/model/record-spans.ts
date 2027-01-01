import { GAP_X, type SlotAxis } from "./slot-axis.ts";
import type { BarCounts } from "./stacked-bars.ts";

/** 기록이 있는 칸끼리, 또는 없는 칸끼리 이어진 자리(px)다. */
export interface RecordSpan {
  isRecorded: boolean;
  left: number;
  right: number;
}

/** 이미 온 칸만 나눈다. 모든 칸에 기록이 없으면 오지 않은 칸까지 한 자리다. */
export const recordSpans = (
  bars: BarCounts[],
  { axis, comeCount }: { axis: SlotAxis; comeCount: number },
): RecordSpan[] => {
  if (bars.every((counts) => counts === null)) {
    return [{ isRecorded: false, left: 0, right: axis.width }];
  }

  const isRecordedAt = (index: number) => bars[index] !== null;
  const barRightOf = (index: number) => axis.leftOf(index) + axis.barX;
  const edgeOf = (index: number) =>
    index === bars.length ? axis.width : axis.leftOf(index);
  const starts = bars.flatMap((_, index) =>
    index < comeCount &&
    (index === 0 || isRecordedAt(index) !== isRecordedAt(index - 1))
      ? [index]
      : [],
  );

  return starts
    .map((start, nth): RecordSpan => {
      const end = starts[nth + 1] ?? comeCount;
      if (isRecordedAt(start)) {
        return {
          isRecorded: true,
          left: axis.leftOf(start),
          right: end === comeCount ? edgeOf(end) : barRightOf(end - 1),
        };
      }

      return {
        isRecorded: false,
        left:
          start === 0
            ? 0
            : Math.max(axis.leftOf(start), barRightOf(start - 1) + GAP_X),
        right: end === bars.length ? axis.width : axis.leftOf(end) - GAP_X,
      };
    })
    .filter(({ left, right }) => left < right);
};
