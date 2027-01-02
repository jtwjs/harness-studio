import { AGAIN_WORD } from "@/entities/rule";

export const LEGEND_WORDS = {
  length: "왼쪽은 돈 시간, 오른쪽은 다음 행동까지",
  again: `같은 훅에 ${AGAIN_WORD}`,
  "check-blocked": "게이트 막힘",
  "check-passed": "게이트 통과",
  "check-skipped": "게이트 건너뜀 · 오류",
  commit: "커밋",
  merged: "PR · 머지",
};

export type LegendKind = keyof typeof LEGEND_WORDS;
