import { formatClock } from "@/entities/day";
import { hookWord } from "@/entities/rule";

import { MARK_PAIR_GAP_X } from "../config/mark-sizes.ts";
import { AGAIN_WORD } from "../config/timeline.ts";
import { type MarkGroup, placeMarks } from "../lib/block-marks.ts";
import { linkMarks } from "../lib/link-path.ts";
import { markWords } from "./action-words";
import type { BoardAction } from "./day-board.ts";
import type { BoardWindow } from "./board-window.ts";

const MARK_X = 13;
/** 네모의 왼쪽 끝에서 띄워, 가장 좁은 네모에도 닿는다. */
const MARK_INSET_X = 1;
const MARK_ABOVE_Y = 7;
const MARK_LEVEL_Y = 15;

type SideText = {
  text: string;
  isHook: boolean;
  /** 또 막힌 표시로 가는 선이 오른쪽으로 나가 글을 그 위에 쓴다. */
  isRaised: boolean;
};

export type BoardMark = {
  id: string;
  /** 묶음의 마지막 행동이다. */
  call: string;
  words: string;
  clock: string;
  count: number;
  /** 여러 작업의 막힘이 묶였으면 `null`이다. */
  work: string | null;
  /** 옆에 쓸 글이다. 묶였거나 고르지 않은 작업이거나 자리가 없으면 `null`이다. */
  side: SideText | null;
  isPaired: boolean;
  isDim: boolean;
  isSelected: boolean;
  x: number;
  y: number;
  blockTopY: number;
};

export type BoardMarkLink = {
  id: string;
  path: string;
  work: string | null;
  isDim: boolean;
};

type Block = {
  id: string;
  kind: string;
  x: number;
  againOf: string | null;
  hook: string;
  isAgain: boolean;
  isDim: boolean;
  item: BoardAction;
};

const listBlocks = (
  actions: BoardAction[],
  { toX, workKey }: BoardWindow,
): Block[] => {
  const lastOfHook = new Map<string, string>();

  return actions.flatMap((item) =>
    item.action.blocks.map(({ hook, again }, index): Block => {
      const { call, work } = item.action;
      const id = `${call} ${index}`;
      const hookKey = `${work} ${hook}`;
      const earlier = lastOfHook.get(hookKey) ?? null;
      lastOfHook.set(hookKey, id);
      const isDim = workKey !== null && work !== workKey;

      return {
        id,
        kind: `${item.lane} ${isDim} ${hook}`,
        x: toX(item.span.startMs) + MARK_INSET_X,
        againOf: again ? earlier : null,
        hook,
        isAgain: again,
        isDim,
        item,
      };
    }),
  );
};

export const placeBoardMarks = (
  actions: BoardAction[],
  window: BoardWindow,
  selectedCall: string | undefined,
): { marks: BoardMark[]; links: BoardMarkLink[] } => {
  const blocks = listBlocks(actions, window);
  const blockOf = new Map(blocks.map((block) => [block.id, block]));
  const { groups, links } = placeMarks(blocks, {
    sizeX: MARK_X,
    pairGapX: MARK_PAIR_GAP_X,
  });

  const toMark = (
    { ids, x, level, paired }: MarkGroup,
    index: number,
  ): BoardMark | null => {
    const inGroup = ids.flatMap((id) => blockOf.get(id) ?? []);
    const first = inGroup[0];
    const last = inGroup.at(-1);
    if (!first || !last) return null;

    const { work } = first.item.action;

    return {
      id: first.id,
      call: last.item.action.call,
      words: markWords({
        hook: first.hook,
        isAgain: inGroup.some(({ isAgain }) => isAgain),
        count: inGroup.length,
      }),
      clock: formatClock(last.item.span.startMs),
      count: inGroup.length,
      work: inGroup.every(({ item }) => item.action.work === work)
        ? work
        : null,
      side:
        inGroup.length > 1 || first.isDim
          ? null
          : {
              text: first.isAgain ? AGAIN_WORD : hookWord(first.hook),
              isHook: !first.isAgain,
              isRaised: links.some(({ from }) => from === index),
            },
      isPaired: paired,
      isDim: first.isDim,
      isSelected: inGroup.some(({ item }) => item.action.call === selectedCall),
      x,
      y: first.item.topY - MARK_ABOVE_Y - level * MARK_LEVEL_Y,
      blockTopY: first.item.topY,
    };
  };
  const marks = groups.map(toMark);

  return {
    marks: marks.flatMap((mark) =>
      mark && window.isNear(mark.x, MARK_X) ? [mark] : [],
    ),
    links: links.flatMap(({ from, to }) => {
      const earlier = marks[from];
      const later = marks[to];
      if (!earlier || !later) return [];

      const startX = earlier.x + (earlier.isPaired ? MARK_PAIR_GAP_X : 0);
      if (!window.isNear(startX, later.x - startX)) return [];

      return [
        {
          id: `${earlier.id} ${later.id}`,
          path: linkMarks({ x: startX, y: earlier.y }, later),
          work: earlier.work === later.work ? later.work : null,
          isDim: later.isDim,
        },
      ];
    }),
  };
};
