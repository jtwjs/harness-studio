import type { Device } from "../config/day-words.ts";

const COUNT_Y = 3;
/** 한 번뿐인 것도 이만큼은 보인다. */
const LEAST_Y = 4;

/** 칸에 쌓는 장치마다의 수다. 기록이 없는 칸이면 `null`이다. */
export type BarCounts = Partial<Record<Device, number>> | null;

interface StackSize {
  /** 막대가 설 자리의 높이(px)다. */
  height: number;
  /** 같은 눈금을 쓰는 칸 가운데 가장 많은 수다. */
  most: number;
}

export const NO_COUNTS = { hook: 0, rule: 0 };

/** 칸마다 장치의 높이(px)다. */
export const stackBars = (
  slots: Record<Device, number>[],
  { height, most }: StackSize,
): Record<Device, number>[] => {
  const paddingY = LEAST_Y - COUNT_Y;
  const countY =
    most * COUNT_Y + paddingY <= height ? COUNT_Y : (height - LEAST_Y) / most;
  const heightOf = (count: number) =>
    count === 0 ? 0 : Math.max(LEAST_Y, Math.floor(count * countY));

  return slots.map(({ hook, rule }) => ({
    hook: heightOf(hook),
    rule: heightOf(rule),
  }));
};

/** 한 칸에 쌓은 수 가운데 가장 많은 것이다. */
export const mostStacked = (bars: BarCounts[]): number =>
  Math.max(
    0,
    ...bars.map((counts) =>
      Object.values(counts ?? {}).reduce((sum, count) => sum + count, 0),
    ),
  );

/** 한 칸에 쌓은 막대의 전체 높이(px)다. */
export const stackedY = (counts: BarCounts, size: StackSize): number =>
  stackBars([{ ...NO_COUNTS, ...counts }], size).reduce(
    (sum, { hook, rule }) => sum + hook + rule,
    0,
  );
