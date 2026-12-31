import { BLOCK_Y } from "./lane-stack.ts";

type Box = { x: number; widthX: number; topY: number };

const BEND_X = 8;
const BEND_RADIUS = 4;
const ARROW_X = 6;
const ARROW_Y = 3;

const arrowTo = (tipX: number, y: number) =>
  `M${tipX - ARROW_X} ${y - ARROW_Y}L${tipX} ${y}L${tipX - ARROW_X} ${y + ARROW_Y}Z`;

/** 앞 네모에서 뒤 네모의 왼쪽 가운데로 간다. 맞닿은 네모면 `null`이다. */
export const linkBoxes = (
  from: Box,
  to: Box,
): { line: string; arrow: string | null } | null => {
  const tipX = to.x - 1;
  const y = to.topY + BLOCK_Y / 2;
  const fromEndX = from.x + from.widthX;

  if (from.topY === to.topY) {
    return tipX - fromEndX < ARROW_X
      ? null
      : { line: `M${fromEndX} ${y}H${tipX}`, arrow: arrowTo(tipX, y) };
  }

  const isDown = to.topY > from.topY;
  const startY = isDown ? from.topY + BLOCK_Y : from.topY;
  const bendX = Math.max(from.x + 1, Math.min(to.x - BEND_X, fromEndX - 1));
  const radius = Math.max(0, Math.min(BEND_RADIUS, tipX - bendX));
  const curveY = isDown ? y - radius : y + radius;

  return {
    line: `M${bendX} ${startY}V${curveY}Q${bendX} ${y} ${bendX + radius} ${y}H${Math.max(tipX, bendX + radius)}`,
    arrow: tipX - bendX >= ARROW_X ? arrowTo(tipX, y) : null,
  };
};

const AGAIN_RADIUS = 6;

/** 막힘 표시의 가운데에서 또 막힌 표시의 가운데로 간다. */
export const linkMarks = (
  from: { x: number; y: number },
  to: { x: number; y: number },
): string => {
  const distanceY = Math.abs(to.y - from.y);
  const radius = Math.min(AGAIN_RADIUS, distanceY, Math.abs(to.x - from.x));
  if (radius === 0) return `M${from.x} ${from.y}L${to.x} ${to.y}`;

  const turnedY = from.y + Math.sign(to.y - from.y) * radius;

  return `M${from.x} ${from.y}H${to.x - radius}Q${to.x} ${from.y} ${to.x} ${turnedY}V${to.y}`;
};
