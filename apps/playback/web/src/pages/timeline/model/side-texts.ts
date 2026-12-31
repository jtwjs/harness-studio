import {
  MARK_PAIR_GAP_X,
  SIDE_TEXT_RAISE_Y,
  SIDE_TEXT_X,
} from "../config/mark-sizes.ts";
import { textX } from "../lib/block-label.ts";
import { BLOCK_Y } from "../lib/lane-stack.ts";
import type { BoardBlock } from "./board-blocks.ts";
import type { BoardMade } from "./board-made.ts";
import type { BoardMark } from "./board-marks.ts";

const TEXT_Y = 14;
const TEXT_END_X = 2;
const MARK_REACH = 8;
const COUNT_X = 16;
const MADE_REACH = 7;
/** 네모의 글 앞에 두는 아이콘과 틈의 폭이다. */
const ICON_X = 21;
const LABEL_INSET_Y = 4;

type Area = { x: number; endX: number; y: number; endY: number };

const isOver = (one: Area, other: Area) =>
  one.x < other.endX &&
  other.x < one.endX &&
  one.y < other.endY &&
  other.y < one.endY;

const markArea = ({ x, y, count, isPaired }: BoardMark): Area => ({
  x: x - MARK_REACH,
  endX:
    x +
    MARK_REACH +
    (isPaired ? MARK_PAIR_GAP_X : 0) +
    (count > 1 ? COUNT_X : 0),
  y: y - MARK_REACH,
  endY: y + MARK_REACH,
});

const madeArea = ({ x, y, name, count }: BoardMade): Area => ({
  x: x - MADE_REACH - (name === null ? 0 : textX(name)),
  endX: x + MADE_REACH + (count > 1 ? COUNT_X : 0),
  y: y - MADE_REACH,
  endY: y + MADE_REACH,
});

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

export const fitSideTexts = (
  marks: BoardMark[],
  { blocks, made }: { blocks: BoardBlock[]; made: BoardMade[] },
): BoardMark[] => {
  const taken = [...blocks.flatMap(labelAreas), ...made.map(madeArea)];
  const markAreas = marks.map(markArea);
  const placed: Area[] = [];

  return marks.map((mark, index) => {
    const { side, x, y } = mark;
    if (!side) return mark;

    const middleY = side.isRaised ? y - SIDE_TEXT_RAISE_Y : y;
    const area = {
      x: x + SIDE_TEXT_X,
      endX: x + SIDE_TEXT_X + textX(side.text) + TEXT_END_X,
      y: middleY - TEXT_Y / 2,
      endY: middleY + TEXT_Y / 2,
    };
    const isCovered =
      taken.some((other) => isOver(area, other)) ||
      placed.some((other) => isOver(area, other)) ||
      markAreas.some((other, at) => at !== index && isOver(area, other));
    if (isCovered) return { ...mark, side: null };

    placed.push(area);

    return mark;
  });
};
