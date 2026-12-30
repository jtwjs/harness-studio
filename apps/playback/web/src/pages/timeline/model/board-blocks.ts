import { type ToolKind, toolKindOf, toolWordOf } from "@/entities/day";
import type { DayResponse } from "@/shared/api";

import { type BlockLabel, placeLabel } from "../lib/block-label.ts";
import { widenHits } from "../lib/hit-areas.ts";
import { linkBoxes } from "../lib/link-path.ts";
import { linkActions, linkInstructions } from "./action-links.ts";
import { type ActionWords, actionWords } from "./action-words";
import type { BoardWindow } from "./board-window.ts";
import type { BoardAction } from "./day-board.ts";
import type { StageLane } from "./stage-lanes.ts";

const NARROW_X = 6;
const MIN_X = 2;
/** 깃발의 대가 서는 자리다. */
export const FLAG_BOX = { widthX: 1, topY: 14 };

export type BoardBlock = {
  call: string;
  work: string;
  lane: StageLane;
  tool: ToolKind;
  words: ActionWords;
  /** 고르지 않은 작업의 네모면 작업의 이름이고, 아니면 `null`이다. */
  dimWork: string | null;
  label: BlockLabel | null;
  labelText: string;
  isNarrow: boolean;
  isSelected: boolean;
  /** 바닥에 초점이 있을 때 초점 테를 두른다. */
  isCurrent: boolean;
  x: number;
  widthX: number;
  /** 돈 시간의 폭이다. */
  runX: number;
  topY: number;
  hit: { x: number; widthX: number };
};

export type BoardLink = {
  id: string;
  work: string;
  /** 지시에서 떠난 선이면 `null`이다. */
  lane: StageLane | null;
  line: string;
  arrow: string | null;
};

const boxOf = ({ span, topY }: BoardAction, { toX }: BoardWindow) => {
  const x = toX(span.startMs);

  return { x, topY, widthX: Math.max(MIN_X, toX(span.endMs) - x) };
};

const withHits = <Block extends Omit<BoardBlock, "hit">>(blocks: Block[]) =>
  [...Map.groupBy(blocks, ({ topY }) => topY).values()].flatMap((row) => {
    const hits = widenHits(row);

    return row.map((block, index) => ({
      ...block,
      hit: hits[index] ?? block,
    }));
  });

export type BlockChoice = {
  selectedCall: string | undefined;
  /** 화면에서 멀어도 놓는다. 낭독기가 바닥에서 이 네모를 찾는다. */
  currentCall: string | undefined;
};

export const placeBlocks = (
  actions: BoardAction[],
  works: DayResponse["works"],
  window: BoardWindow,
  { selectedCall, currentCall }: BlockChoice,
): BoardBlock[] => {
  const workNames = new Map(works.map(({ key, name }) => [key, name]));
  const near = actions.flatMap((item) => {
    const { action, span, lane } = item;
    const box = boxOf(item, window);
    const isCurrent = action.call === currentCall;
    if (!isCurrent && !window.isNear(box.x, box.widthX)) return [];

    const isDim = window.workKey !== null && action.work !== window.workKey;
    const runX =
      span.runEndMs === null
        ? 0
        : Math.min(
            box.widthX,
            Math.max(MIN_X, window.toX(span.runEndMs) - box.x),
          );
    const labelText = action.targetName ?? toolWordOf(action.tool);

    return [
      {
        ...box,
        call: action.call,
        work: action.work,
        lane,
        tool: toolKindOf(action.tool),
        words: actionWords(action, span),
        dimWork: isDim ? (workNames.get(action.work) ?? action.work) : null,
        label: placeLabel({
          text: isDim ? null : labelText,
          runX,
          widthX: box.widthX,
        }),
        labelText,
        isNarrow: box.widthX < NARROW_X,
        isSelected: action.call === selectedCall,
        isCurrent,
        runX,
      },
    ];
  });

  return withHits(near).toSorted((one, other) => one.x - other.x);
};

/** 고르지 않은 작업의 선은 긋지 않는다. */
export const placeLinks = (
  actions: BoardAction[],
  instructions: DayResponse["instructions"],
  window: BoardWindow,
): BoardLink[] => {
  const shown = actions.filter(
    ({ action }) => window.workKey === null || action.work === window.workKey,
  );
  const itemOf = new Map(shown.map((item) => [item.action.call, item]));

  return linkActions({
    actions: shown.map(({ action }) => action),
    instructions,
  }).flatMap(({ from, to }) => {
    const earlier = itemOf.get(from);
    const later = itemOf.get(to);
    if (!earlier || !later) return [];

    const start = boxOf(earlier, window);
    const end = boxOf(later, window);
    if (!window.isNear(start.x, end.x - start.x)) return [];

    const path = linkBoxes(start, end);

    return path
      ? [
          {
            id: `${from} ${to}`,
            work: later.action.work,
            lane: earlier.lane,
            ...path,
          },
        ]
      : [];
  });
};

/** 깃발에서 그 지시로 시작한 행동까지다. 고르지 않은 작업의 선은 긋지 않는다. */
export const placeInstructionLinks = (
  actions: BoardAction[],
  instructions: DayResponse["instructions"],
  window: BoardWindow,
): BoardLink[] => {
  const itemOf = new Map(actions.map((item) => [item.action.call, item]));

  return linkInstructions({
    actions: actions.map(({ action }) => action),
    instructions: instructions.filter(
      ({ work }) => window.workKey === null || work === window.workKey,
    ),
  }).flatMap(({ at, to }) => {
    const first = itemOf.get(to);
    if (!first) return [];

    const start = { ...FLAG_BOX, x: window.toX(Date.parse(at)) };
    const end = boxOf(first, window);
    if (!window.isNear(start.x, end.x - start.x)) return [];

    const path = linkBoxes(start, end);

    return path
      ? [{ id: `${at} ${to}`, work: first.action.work, lane: null, ...path }]
      : [];
  });
};
