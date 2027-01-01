import {
  CHECK_HIT_SIZE,
  CHECK_MARK_SIZE,
  MARK_COUNT_X,
  PASS_APART_X,
  PASS_GATHER_X,
  STOP_GATHER_X,
  STOP_STEP_Y,
} from "../config/mark-sizes";
import { gatherMarks } from "./block-marks";

export type Area = { x: number; endX: number; y: number; endY: number };
type Point = { x: number; y: number };
type Spot = {
  /** 같은 것끼리만 묶는다. */
  kind: string;
  lane: string;
  x: number;
  homeY: number;
};
/** `x` · `y`는 표시의 가운데다. */
export type SettledGroup<Mark> = Point & { marks: Mark[] };

const isOver = (one: Area, other: Area) =>
  one.x < other.endX &&
  other.x < one.endX &&
  one.y < other.endY &&
  other.y < one.endY;

const isFree = (area: Area, taken: Area[]) =>
  !taken.some((other) => isOver(area, other));

const squareAt = ({ x, y }: Point, size: number): Area => ({
  x: x - size / 2,
  endX: x + size / 2,
  y: y - size / 2,
  endY: y + size / 2,
});

const groupArea = (point: Point, count: number): Area => {
  const mark = squareAt(point, CHECK_MARK_SIZE);

  return count > 1 ? { ...mark, endX: mark.endX + MARK_COUNT_X } : mark;
};

/** 제자리, 한 칸 아래, 그다음은 빌 때까지 위로 찾는다. */
const findFreeY = (homeY: number, isFreeAt: (y: number) => boolean) => {
  const near = [homeY, homeY + STOP_STEP_Y].find(isFreeAt);
  if (near !== undefined) return near;

  let y = homeY - STOP_STEP_Y;
  while (!isFreeAt(y)) y -= STOP_STEP_Y;

  return y;
};

/** 막힘은 하나도 빠뜨리지 않는다. `x`가 작은 것부터 받는다. */
export const settleStops = <Mark extends Spot>(
  spots: Mark[],
  taken: Area[],
): SettledGroup<Mark>[] => {
  const filled = [...taken];

  return gatherMarks(spots, STOP_GATHER_X).flatMap(({ x, marks }) => {
    const first = marks[0];
    if (!first) return [];

    const y = findFreeY(first.homeY, (tryY) =>
      isFree(groupArea({ x, y: tryY }, marks.length), filled),
    );
    filled.push(groupArea({ x, y }, marks.length));

    return [{ x, y, marks }];
  });
};

/** 둘 자리가 없는 묶음은 낸 것에서 빠진다. `x`가 작은 것부터 받는다. */
export const settlePasses = <Mark extends Spot>(
  spots: Mark[],
  stops: Area[],
): SettledGroup<Mark>[] => {
  const placed: { lane: string; x: number }[] = [];

  return gatherMarks(spots, PASS_GATHER_X).flatMap(({ marks }) => {
    const free = marks.find(
      ({ lane, x, homeY }) =>
        isFree(groupArea({ x, y: homeY }, marks.length), stops) &&
        placed.every(
          (other) =>
            other.lane !== lane || Math.abs(x - other.x) >= PASS_APART_X,
        ),
    );
    if (!free) return [];

    placed.push({ lane: free.lane, x: free.x });

    return [{ x: free.x, y: free.homeY, marks }];
  });
};

const cutHit = (hit: Area, point: Point, other: Point): Area => {
  if (!isOver(squareAt(point, CHECK_HIT_SIZE), squareAt(other, CHECK_HIT_SIZE)))
    return hit;

  const middleX = (point.x + other.x) / 2;
  const middleY = (point.y + other.y) / 2;
  if (Math.abs(other.x - point.x) > Math.abs(other.y - point.y)) {
    return other.x > point.x
      ? { ...hit, endX: Math.min(hit.endX, middleX) }
      : { ...hit, x: Math.max(hit.x, middleX) };
  }

  return other.y > point.y
    ? { ...hit, endY: Math.min(hit.endY, middleY) }
    : { ...hit, y: Math.max(hit.y, middleY) };
};

/** `checks`의 차례로 누르는 칸을 낸다. 이웃과 겹치면 둘의 가운데까지만 받는다. */
export const shareHits = (checks: Point[], neighbors: Point[]): Area[] =>
  checks.map((check, index) =>
    [...checks.filter((_, at) => at !== index), ...neighbors].reduce<Area>(
      (hit, other) => cutHit(hit, check, other),
      squareAt(check, CHECK_HIT_SIZE),
    ),
  );
