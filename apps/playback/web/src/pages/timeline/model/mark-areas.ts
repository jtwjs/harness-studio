import { MARK_COUNT_X, MARK_PAIR_GAP_X } from "../config/mark-sizes.ts";
import type { Area } from "../lib/area.ts";
import { textX } from "../lib/block-label.ts";
import type { BoardMade } from "./board-made.ts";

const MADE_REACH = 7;

type Sign = { x: number; y: number; count: number; isPaired?: boolean };

/** `reach`는 표시의 가운데에서 끝까지다. 옆에 쓰는 묶음의 수까지 든다. */
export const markArea = (
  { x, y, count, isPaired = false }: Sign,
  reach: number,
): Area => ({
  x: x - reach,
  endX:
    x +
    reach +
    (isPaired ? MARK_PAIR_GAP_X : 0) +
    (count > 1 ? MARK_COUNT_X : 0),
  y: y - reach,
  endY: y + reach,
});

export const madeArea = ({ x, y, name, count }: BoardMade): Area => ({
  x: x - MADE_REACH - (name === null ? 0 : textX(name)),
  endX: x + MADE_REACH + (count > 1 ? MARK_COUNT_X : 0),
  y: y - MADE_REACH,
  endY: y + MADE_REACH,
});
