import type { DayAction, DayResponse } from "@/shared/api";

type StageCount = { actions: number; blocks: number };
export type DayCounts = {
  blocks: number;
  stages: Record<DayAction["stage"], StageCount>;
};

const countBlocks = (actions: DayAction[]) =>
  actions.reduce((sum, { blocks }) => sum + blocks.length, 0);

/** `workKey`가 `null`이면 모든 작업을 센다. */
export const countDay = (
  actions: DayAction[],
  workKey: string | null,
): DayCounts => {
  const counted =
    workKey === null ? actions : actions.filter(({ work }) => work === workKey);
  const countStage = (stage: DayAction["stage"]): StageCount => {
    const inStage = counted.filter((action) => action.stage === stage);

    return { actions: inStage.length, blocks: countBlocks(inStage) };
  };

  return {
    blocks: countBlocks(counted),
    stages: {
      design: countStage("design"),
      plan: countStage("plan"),
      implement: countStage("implement"),
      review: countStage("review"),
      retro: countStage("retro"),
      "wrap-up": countStage("wrap-up"),
      unknown: countStage("unknown"),
      outside: countStage("outside"),
    },
  };
};

export const countInstructions = (
  instructions: DayResponse["instructions"],
  workKey: string | null,
): number =>
  workKey === null
    ? instructions.length
    : instructions.filter(({ work }) => work === workKey).length;

export const countUnknownWork = (
  violations: DayResponse["violations"],
): number => violations.filter(({ work }) => work === null).length;

/** `workKey`가 `null`이면 작업을 모르는 위반까지 센다. */
export const countViolations = (
  violations: DayResponse["violations"],
  workKey: string | null,
): number =>
  workKey === null
    ? violations.length
    : violations.filter(({ work }) => work === workKey).length;
