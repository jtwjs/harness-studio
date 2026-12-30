export const ROW_Y = 28;
export const BLOCK_Y = 22;
const INSTRUCTION_LANE_Y = 45;
const LANE_TOP_Y = 14;
const LANE_REST_Y = 15;

export type LanePlace = { topY: number; heightY: number };

export type LaneStack = {
  instruction: LanePlace;
  lanes: LanePlace[];
  heightY: number;
};

/** 맨 위에 지시 칸을 두고 그 아래로 `rowCounts`의 차례로 쌓는다. */
export const stackLanes = (rowCounts: number[]): LaneStack => {
  let topY = INSTRUCTION_LANE_Y;
  const lanes = rowCounts.map((rowCount): LanePlace => {
    const lane = { topY, heightY: Math.max(1, rowCount) * ROW_Y + LANE_REST_Y };
    topY += lane.heightY;

    return lane;
  });

  return {
    instruction: { topY: 0, heightY: INSTRUCTION_LANE_Y },
    lanes,
    heightY: topY,
  };
};

export const blockTopY = (lane: LanePlace, row: number) =>
  lane.topY + LANE_TOP_Y + row * ROW_Y;
