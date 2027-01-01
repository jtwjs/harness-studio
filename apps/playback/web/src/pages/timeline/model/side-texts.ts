import { SIDE_TEXT_RAISE_Y, SIDE_TEXT_X } from "../config/mark-sizes.ts";
import { type Area, isOver } from "../lib/area.ts";
import { textX } from "../lib/block-label.ts";
import { BLOCK_Y } from "../lib/lane-stack.ts";
import type { BoardBlock } from "./board-blocks.ts";
import type { BoardCheck } from "./board-checks.ts";
import type { BoardMade } from "./board-made.ts";
import type { BoardMark } from "./board-marks.ts";
import { madeArea, markArea } from "./mark-areas.ts";

const TEXT_Y = 14;
const TEXT_END_X = 2;
const MARK_REACH = 8;
/** 네모의 글 앞에 두는 아이콘과 틈의 폭이다. */
const ICON_X = 21;
const LABEL_INSET_Y = 4;

const labelAreas = ({
  label,
  labelText,
  x,
  runX,
  widthX,
  topY,
}: BoardBlock): Area[] => {
  if (!label) return [];

  const zoneX = label.zone === "run" ? x : x + runX;
  const zoneWidthX = label.zone === "run" ? runX : widthX - runX;

  return [
    {
      x: zoneX,
      endX: zoneX + (label.text ? textX(labelText) + ICON_X : zoneWidthX),
      y: topY + LABEL_INSET_Y,
      endY: topY + BLOCK_Y - LABEL_INSET_Y,
    },
  ];
};

const textArea = (text: string, x: number, middleY: number): Area => ({
  x: x + SIDE_TEXT_X,
  endX: x + SIDE_TEXT_X + textX(text) + TEXT_END_X,
  y: middleY - TEXT_Y / 2,
  endY: middleY + TEXT_Y / 2,
});

interface SideTextOptions {
  marks: BoardMark[];
  checks: BoardCheck[];
  blocks: BoardBlock[];
  made: BoardMade[];
}

/** 훅 막힘의 글을 먼저 놓고, 남은 자리에 게이트의 글을 놓는다. */
export const fitSideTexts = ({
  marks,
  checks,
  blocks,
  made,
}: SideTextOptions): { marks: BoardMark[]; checks: BoardCheck[] } => {
  const taken = [...blocks.flatMap(labelAreas), ...made.map(madeArea)];
  const signs = [...marks, ...checks].map((sign) => ({
    sign,
    area: markArea(sign, MARK_REACH),
  }));
  const takeRoom = (area: Area, sign: BoardMark | BoardCheck) => {
    const isCovered =
      taken.some((other) => isOver(area, other)) ||
      signs.some((other) => other.sign !== sign && isOver(area, other.area));
    if (!isCovered) taken.push(area);

    return !isCovered;
  };

  return {
    marks: marks.map((mark) => {
      const { side, x, y } = mark;
      if (!side) return mark;

      const middleY = side.isRaised ? y - SIDE_TEXT_RAISE_Y : y;

      return takeRoom(textArea(side.text, x, middleY), mark)
        ? mark
        : { ...mark, side: null };
    }),
    checks: checks.map((check) => {
      const { name, x, y } = check;
      if (name === null) return check;

      return takeRoom(textArea(name, x, y), check)
        ? check
        : { ...check, name: null };
    }),
  };
};
