import { formatCount } from "@/shared/lib/format-count";

import type { LaneCount } from "./stage-lanes.ts";

const NAME_LINE_Y = 20;
const LINE_Y = 16;
/** 글의 위아래에 비우는 폭을 합친 것이다. */
const PADDING_Y = 10;
/** 행동의 줄이 하나인 칸에도 들어가는 글의 줄 수다. */
const FREE_LINES = 2;

/** 단계 이름의 아래에 쓰는 줄이다. 넓은 화면에서 행동의 수는 이름과 한 줄이라 들지 않는다. */
export const laneLines = (
  { actions, blocks, violations, checks }: LaneCount,
  isWide: boolean,
): string[] => {
  const wordsOf = (counts: [string, number][]) =>
    counts
      .filter(([, count]) => count > 0)
      .map(([word, count]) => `${word} ${formatCount(count)}`);
  const devices = [
    wordsOf([
      ["훅 막힘", blocks],
      ["위반", violations],
    ]),
    wordsOf([
      ["게이트", checks.ran],
      ["막힘", checks.blocked],
    ]),
  ].filter((words) => words.length > 0);

  return isWide
    ? devices.map((words) => words.join(" · "))
    : [`행동 ${formatCount(actions)}`, ...devices.flat()];
};

/** 행동의 줄이 하나인 칸에도 들어가는 글이면 0이다. */
export const laneTextY = (count: LaneCount | null, isWide: boolean): number => {
  if (!count) return 0;

  const lines = laneLines(count, isWide).length;

  return lines + 1 > FREE_LINES ? NAME_LINE_Y + lines * LINE_Y + PADDING_Y : 0;
};
