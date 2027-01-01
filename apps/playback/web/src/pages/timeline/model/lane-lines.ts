import { formatCount } from "@/shared/lib/format-count";

import type { LaneCount } from "./stage-lanes.ts";

const NAME_LINE_Y = 20;
const LINE_Y = 16;
/** 글의 위아래에 비우는 폭을 합친 것이다. */
const PADDING_Y = 10;
/** 행동의 줄이 하나인 칸에도 들어가는 글의 줄 수다. */
const FREE_LINES = 2;

export type LaneTexts = {
  /** 단계 이름과 한 줄에 쓴다. 좁은 화면이면 `null`이다. */
  beside: string | null;
  /** 단계 이름의 아래에 한 줄씩 쓴다. */
  below: string[];
};

export const laneTexts = (
  { actions, blocks, violations, checks }: LaneCount,
  isWide: boolean,
): LaneTexts => {
  const wordsOf = (counts: [string, number][]) =>
    counts
      .filter(([, count]) => count > 0)
      .map(([word, count]) => `${word} ${formatCount(count)}`);
  const actionWords = `행동 ${formatCount(actions)}`;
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
    ? { beside: actionWords, below: devices.map((words) => words.join(" · ")) }
    : { beside: null, below: [actionWords, ...devices.flat()] };
};

/** 행동의 줄이 하나인 칸에도 들어가는 글이면 0이다. */
export const laneTextY = (count: LaneCount | null, isWide: boolean): number => {
  if (!count) return 0;

  const lines = laneTexts(count, isWide).below.length;

  return lines + 1 > FREE_LINES ? NAME_LINE_Y + lines * LINE_Y + PADDING_Y : 0;
};
