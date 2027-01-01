import type { Check } from "@/shared/api";

import {
  CHECK_MARK_SIZE,
  MARK_ABOVE_Y,
  MARK_PAIR_GAP_X,
} from "../config/mark-sizes.ts";
import type { Area } from "../lib/area.ts";
import {
  type SettledGroup,
  settlePasses,
  settleStops,
  shareHits,
} from "../lib/check-places.ts";
import type { BoardBlock } from "./board-blocks.ts";
import type { BoardMade } from "./board-made.ts";
import type { BoardMark } from "./board-marks.ts";
import type { BoardWindow } from "./board-window.ts";
import { checkName, type CheckWords, checkWords } from "./check-words.ts";
import type { BoardAction, DayBoard } from "./day-board.ts";
import { madeArea, markArea } from "./mark-areas.ts";
import { fitSideTexts, fixedAreas } from "./side-texts.ts";

const REACH = CHECK_MARK_SIZE / 2;

export type BoardCheck = {
  id: string;
  /** 묶음의 마지막 확인을 부른 행동이다. */
  call: string;
  checks: Check[];
  words: CheckWords;
  /** 통과의 모양은 통과가 있고 오류가 없는 묶음만 쓴다. */
  shape: "blocked" | "passed" | "skipped";
  count: number;
  /** 여러 작업의 확인이 묶였으면 `null`이다. */
  work: string | null;
  /** 옆에 쓸 글이다. 묶였거나 고르지 않은 작업이거나 자리가 없으면 `null`이다. */
  name: string | null;
  isDim: boolean;
  isSelected: boolean;
  /** 표시의 가운데다. */
  x: number;
  y: number;
  /** 누르는 칸이고 바닥의 자리다. */
  hit: Area;
};

type CheckSpot = {
  kind: string;
  lane: string;
  x: number;
  homeY: number;
  check: Check;
  item: BoardAction;
  isDim: boolean;
};

interface PlacedSigns {
  marks: BoardMark[];
  blocks: BoardBlock[];
  made: BoardMade[];
  selectedCall: string | undefined;
}

const listSpots = (
  checks: Check[],
  { actions }: DayBoard,
  { toX, workKey }: BoardWindow,
): CheckSpot[] => {
  const itemOf = new Map(actions.map((item) => [item.action.call, item]));

  return checks.flatMap((check) => {
    const item = check.call === null ? undefined : itemOf.get(check.call);
    if (!item) return [];

    const isDim = workKey !== null && item.action.work !== workKey;

    return [
      {
        kind: `${item.lane} ${isDim}`,
        lane: item.lane,
        x: toX(Date.parse(check.at)),
        homeY: item.topY - MARK_ABOVE_Y,
        check,
        item,
        isDim,
      },
    ];
  });
};

const shapeOf = (checks: Check[]): BoardCheck["shape"] => {
  const has = (wanted: Check["outcome"]) =>
    checks.some(({ outcome }) => outcome === wanted);
  if (has("blocked")) return "blocked";

  return has("passed") && !has("error") ? "passed" : "skipped";
};

const groupArea = ({ x, y, marks }: SettledGroup<CheckSpot>) =>
  markArea({ x, y, count: marks.length }, REACH);

const toBoardCheck = (
  { x, y, marks: spots }: SettledGroup<CheckSpot>,
  selectedCall: string | undefined,
): Omit<BoardCheck, "hit">[] => {
  const first = spots[0];
  const last = spots.at(-1);
  if (!first || !last) return [];

  const { check, isDim, item } = first;
  const { work } = item.action;
  const checks = spots.map((spot) => spot.check);

  return [
    {
      id: [item.action.call, check.at, check.name, check.outcome].join(" "),
      call: last.item.action.call,
      checks,
      words: checkWords(checks, {
        check: last.check,
        lane: last.item.lane,
        action: last.item.action,
      }),
      shape: shapeOf(checks),
      count: checks.length,
      work: spots.every((spot) => spot.item.action.work === work) ? work : null,
      name: checks.length > 1 || isDim ? null : checkName(check),
      isDim,
      isSelected: spots.some((spot) => spot.item.action.call === selectedCall),
      x,
      y,
    },
  ];
};

/** 부른 행동을 못 찾은 확인과 자리가 없는 통과는 낸 것에서 빠진다. 막힘이 위에 그려지게 맨 뒤에 낸다. */
export const placeBoardChecks = (
  checks: Check[],
  board: DayBoard,
  window: BoardWindow,
  { marks, blocks, made, selectedCall }: PlacedSigns,
): { marks: BoardMark[]; checks: BoardCheck[] } => {
  const spots = listSpots(checks, board, window);
  const isStop = ({ check }: CheckSpot) => check.outcome === "blocked";
  const toNear = (groups: SettledGroup<CheckSpot>[]) =>
    groups
      .filter(({ x }) => window.isNear(x - REACH, CHECK_MARK_SIZE))
      .flatMap((group) => toBoardCheck(group, selectedCall));

  const markAreas = marks.map((mark) => markArea(mark, REACH));
  const stops = settleStops(spots.filter(isStop), [
    ...markAreas,
    ...made.map(madeArea),
  ]);
  const stopTexts = fitSideTexts({
    marks,
    checks: toNear(stops),
    taken: fixedAreas(blocks, made),
  });
  const passes = settlePasses(
    spots.filter((spot) => !isStop(spot)),
    [...markAreas, ...stops.map(groupArea), ...stopTexts.texts],
  );
  const passTexts = fitSideTexts({
    marks: [],
    checks: toNear(passes),
    taken: stopTexts.taken,
  });

  const near = [...passTexts.checks, ...stopTexts.checks];
  const hits = shareHits(
    near,
    marks.flatMap(({ x, y, isPaired }) =>
      isPaired
        ? [
            { x, y },
            { x: x + MARK_PAIR_GAP_X, y },
          ]
        : [{ x, y }],
    ),
  );

  return {
    marks: stopTexts.marks,
    checks: near.flatMap((mark, index) => {
      const hit = hits[index];

      return hit ? [{ ...mark, hit }] : [];
    }),
  };
};
