import type { WorkStagesResponse } from "@/shared/api";

import { STAGE_LANES } from "../config/stage-lanes.ts";

type StageStart = WorkStagesResponse["starts"][number];

export type StageReason = Pick<StageStart, "stage" | "todo" | "why"> & {
  firstMs: number;
  /** 가장 늦게 다시 시작한 때다. 한 번만 시작했으면 `null`이다. */
  againMs: number | null;
};

/** 시작한 단계만 단계의 차례로 준다. 할 일과 이유는 가장 늦게 시작할 때 적은 것이다. */
export const listStageReasons = (starts: StageStart[]): StageReason[] =>
  STAGE_LANES.flatMap((lane) => {
    const own = starts.filter(({ stage }) => stage === lane);
    const first = own[0];
    const last = own.at(-1);
    if (!first || !last) return [];

    return [
      {
        stage: last.stage,
        todo: last.todo,
        why: last.why,
        firstMs: Date.parse(first.at),
        againMs: own.length > 1 ? Date.parse(last.at) : null,
      },
    ];
  });

const NOT_WRITTEN = "적지 않고 넘어갔다";
const MEANINGS = new Map([
  ["할 일 없음", NOT_WRITTEN],
  ["이유 없음", NOT_WRITTEN],
  ["가림", "비밀값 꼴이라 적지 않았다"],
]);

/** 기록이 글 대신 남긴 낱말이면 그 뜻이고, 아니면 받은 글이다. */
export const explainReason = (text: string): string =>
  MEANINGS.get(text) ?? text;
