import type { DayAction, DayResponse } from "@/shared/api";

import type { STAGE_LANES } from "../config/stage-lanes.ts";
import { type CheckCount, countChecks } from "./count-checks.ts";
import { countDay, countInstructions, countViolations } from "./count-day.ts";

export type StageLane = (typeof STAGE_LANES)[number];

export type LaneCount = {
  actions: number;
  blocks: number;
  violations: number;
  /** 부른 행동을 찾은 것만 센다. */
  checks: CheckCount;
};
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
  { actions, instructions, violations, checks, hasStageRecord }: DayResponse,
  workKey: string | null,
): LaneCounts => {
  const placed = actions.map((action) => ({
    ...action,
    stage: laneOf(action, hasStageRecord),
  }));
  const { stages } = countDay(placed, workKey);
  const laneOfCall = new Map(placed.map(({ call, stage }) => [call, stage]));
  const countLane = (lane: StageLane): LaneCount => ({
    ...stages[lane],
    violations: countViolations(
      violations.filter(({ stage }) => stage === lane),
      workKey,
    ),
    checks: countChecks(
      {
        checks: checks.filter(
          ({ call }) => call !== null && laneOfCall.get(call) === lane,
        ),
        actions,
      },
      workKey,
    ),
  });
  const recorded = (lane: StageLane) =>
    hasStageRecord ? countLane(lane) : null;

  return {
    instructions: countInstructions(instructions, workKey),
    stages: {
      design: recorded("design"),
      plan: recorded("plan"),
      implement: recorded("implement"),
      review: recorded("review"),
      retro: recorded("retro"),
      "wrap-up": recorded("wrap-up"),
      unknown: countLane("unknown"),
    },
  };
};
