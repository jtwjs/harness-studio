import type { DayAction, DayResponse } from "@/shared/api";

import { countDay, countInstructions, countViolations } from "./count-day.ts";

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

type LaneCount = { actions: number; blocks: number; violations: number };
export type LaneCounts = {
  instructions: number;
  /** 단계 기록이 없는 날의 여섯 단계는 `null`이다. */
  stages: Record<StageLane, LaneCount | null>;
};

/** 단계 밖의 행동은 단계 모름과 한 칸에 둔다. */
export const laneOf = (
  { stage }: DayAction,
  hasStageRecord: boolean,
): StageLane => (!hasStageRecord || stage === "outside" ? "unknown" : stage);

/** `workKey`가 `null`이면 모든 작업을 센다. */
export const countLanes = (
  { actions, instructions, violations, hasStageRecord }: DayResponse,
  workKey: string | null,
): LaneCounts => {
  const { stages } = countDay(
    actions.map((action) => ({
      ...action,
      stage: laneOf(action, hasStageRecord),
    })),
    workKey,
  );
  const withViolations = (lane: StageLane): LaneCount => ({
    ...stages[lane],
    violations: countViolations(
      violations.filter(({ stage }) => stage === lane),
      workKey,
    ),
  });
  const recorded = (lane: StageLane) =>
    hasStageRecord ? withViolations(lane) : null;

  return {
    instructions: countInstructions(instructions, workKey),
    stages: {
      design: recorded("design"),
      plan: recorded("plan"),
      implement: recorded("implement"),
      review: recorded("review"),
      retro: recorded("retro"),
      "wrap-up": recorded("wrap-up"),
      unknown: withViolations("unknown"),
    },
  };
};
