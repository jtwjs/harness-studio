/** 그림을 읽는 법이다. */
export const LEGEND_WORDS = {
  length: "왼쪽은 돈 시간, 오른쪽은 다음 행동까지",
  again: "같은 훅에 또 막힘",
  commit: "커밋",
  merged: "PR · 머지",
};

export type LegendKind = keyof typeof LEGEND_WORDS;
