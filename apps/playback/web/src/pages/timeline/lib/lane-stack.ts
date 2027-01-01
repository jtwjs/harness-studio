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

/** `textY`는 줄 머리의 글이 차지하는 높이다. */
type LaneContent = { rowCount: number; textY: number };

/** 맨 위에 지시 칸을 두고 그 아래로 `contents`의 차례로 쌓는다. */
export const stackLanes = (contents: LaneContent[]): LaneStack => {
  let topY = INSTRUCTION_LANE_Y;
  const lanes = contents.map(({ rowCount, textY }): LanePlace => {
    const heightY = Math.max(rowCount * ROW_Y + LANE_REST_Y, textY);
    const lane = { topY, heightY };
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
