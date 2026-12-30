import type { DayAction, DayResponse } from "@/shared/api";

import { countDay, countInstructions } from "./count-day.ts";

export const STAGE_LANES = [
  "design",
  "plan",
  "implement",
  "review",
  "retro",
  "wrap-up",
  "unknown",
] as const satisfies DayAction["stage"][];

export type StageLane = (typeof STAGE_LANES)[number];

export type LaneCounts = {
  instructions: number;
  /** 단계 기록이 없는 날의 여섯 단계는 `null`이다. */
  stages: Record<StageLane, { actions: number; blocks: number } | null>;
};

/** 단계 밖의 행동은 단계 모름과 한 칸에 둔다. */
export const laneOf = (
  { stage }: DayAction,
  hasStageRecord: boolean,
): StageLane => (!hasStageRecord || stage === "outside" ? "unknown" : stage);

/** `workKey`가 `null`이면 모든 작업을 센다. */
export const countLanes = (
  { actions, instructions, hasStageRecord }: DayResponse,
  workKey: string | null,
): LaneCounts => {
  const { stages } = countDay(
    actions.map((action) => ({
      ...action,
      stage: laneOf(action, hasStageRecord),
    })),
    workKey,
  );

  return {
    instructions: countInstructions(instructions, workKey),
    stages: hasStageRecord
      ? stages
      : {
          design: null,
          plan: null,
          implement: null,
          review: null,
          retro: null,
          "wrap-up": null,
          unknown: stages.unknown,
        },
  };
};
