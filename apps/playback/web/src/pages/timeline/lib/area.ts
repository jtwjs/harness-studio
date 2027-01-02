export type Area = { x: number; endX: number; y: number; endY: number };

export const isOver = (one: Area, other: Area): boolean =>
  one.x < other.endX &&
  other.x < one.endX &&
  one.y < other.endY &&
  other.y < one.endY;
