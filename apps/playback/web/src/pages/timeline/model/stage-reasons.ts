import type { DayAction, WorkStagesResponse } from "@/shared/api";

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

type Placed = Pick<DayAction, "stage" | "startedAt">;

/** 행동까지 그 단계를 시작했다고 적은 줄이 없으면 `null`이다. */
export const findStarted = (
  starts: StageStart[],
  { stage, startedAt }: Placed,
): {
  start: StageStart;
  /** 그 뒤로 행동까지 다른 단계를 적지 않았다. */
  isLatest: boolean;
} | null => {
  const actionMs = Date.parse(startedAt);
  const earlier = starts.filter(({ at }) => Date.parse(at) <= actionMs);
  const start = earlier.findLast((own) => own.stage === stage);

  return start ? { start, isLatest: start === earlier.at(-1) } : null;
};

/** 단계를 아는 행동이면 `null`이다. */
export const stagelessWords = ({
  stage,
}: Pick<DayAction, "stage">): string | null => {
  if (stage === "outside") return "단계 밖의 행동이다";

  return stage === "unknown" ? "단계를 몰라 할 일과 이유를 고를 수 없다" : null;
};

type ReasonOfAction =
  | { state: "written"; todo: string; why: string }
  | { state: "missing"; words: string };

export const reasonOfAction = (
  starts: StageStart[],
  action: Placed,
): ReasonOfAction => {
  if (starts.length === 0) {
    return {
      state: "missing",
      words: "이 작업은 할 일과 이유를 적지 않았다",
    };
  }

  const started = findStarted(starts, action);
  if (started === null) {
    return {
      state: "missing",
      words: "이 행동 앞에 적은 할 일과 이유가 없다",
    };
  }

  return {
    state: "written",
    todo: explainReason(started.start.todo),
    why: explainReason(started.start.why),
  };
};
