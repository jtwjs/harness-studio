import { formatLength } from "@/entities/day";
import type { DayResponse } from "@/shared/api";

import { FOLD_X, IDLE_LIMIT_MS } from "../config/timeline.ts";
import { placeTicks, type TimeTick } from "../lib/time-ticks.ts";
import { createViewport } from "../lib/view-window.ts";
import {
  type BoardBlock,
  type BoardLink,
  placeBlocks,
  placeLinks,
} from "./board-blocks";
import {
  type BoardMark,
  type BoardMarkLink,
  placeBoardMarks,
} from "./board-marks";
import { openWindow } from "./board-window.ts";
import type { DayBoard } from "./day-board.ts";
import type { OpenedView } from "./opened-view.ts";

const FLAG_TEXT_X = 48;

export type BoardFold = {
  startMs: number;
  length: string;
  x: number;
  widthX: number;
};
export type BoardFlag = {
  id: string;
  x: number;
  isDim: boolean;
  /** 다음 깃발과 가까우면 글을 뺀다. */
  hasText: boolean;
};

export type BoardScene = {
  centerMs: number;
  lengthMs: number;
  ticks: TimeTick[];
  folds: BoardFold[];
  flags: BoardFlag[];
  blocks: BoardBlock[];
  links: BoardLink[];
  marks: BoardMark[];
  markLinks: BoardMarkLink[];
};

interface SceneOptions {
  day: DayResponse;
  board: DayBoard;
  opened: OpenedView;
  /** 바닥의 폭이다. 0보다 크다. */
  viewX: number;
  selectedCall: string | undefined;
}

export const placeScene = ({
  day,
  board,
  opened,
  viewX,
  selectedCall,
}: SceneOptions): BoardScene => {
  const viewport = createViewport({
    spans: board.actions.map(({ span }) => span),
    foldAfterMs: IDLE_LIMIT_MS,
    foldX: FOLD_X,
    viewX,
  });
  const view = viewport.openAt(opened.centerMs, opened.lengthMs);
  const scale = viewport.scaleOf(view);
  const window = openWindow({
    scale,
    centerMs: view.centerMs,
    viewX,
    workKey: opened.workKey,
  });
  const { marks, links: markLinks } = placeBoardMarks(
    board.actions,
    window,
    selectedCall,
  );
  const flags = day.instructions
    .map(({ work, at }, index) => ({
      id: `${work} ${at} ${index}`,
      x: window.toX(Date.parse(at)),
      isDim: opened.workKey !== null && work !== opened.workKey,
    }))
    .toSorted((one, other) => one.x - other.x);

  return {
    centerMs: Math.round(view.centerMs),
    lengthMs: Math.round(viewport.lengthMs(view)),
    ticks: placeTicks({
      scale,
      minuteX: view.minuteX,
      fromX: window.leftX,
      toX: window.leftX + viewX,
    }).map((tick) => ({ ...tick, x: tick.x - window.leftX })),
    folds: scale.folds
      .map(({ startMs, endMs }) => {
        const x = window.toX(startMs);

        return {
          startMs,
          length: formatLength(endMs - startMs),
          x,
          widthX: window.toX(endMs) - x,
        };
      })
      .filter(({ x, widthX }) => window.isVisible(x, widthX)),
    flags: flags
      .map((flag, index) => ({
        ...flag,
        hasText: (flags[index + 1]?.x ?? Infinity) - flag.x >= FLAG_TEXT_X,
      }))
      .filter(({ x }) => window.isVisible(x, FLAG_TEXT_X)),
    blocks: placeBlocks(board.actions, day.works, window, selectedCall),
    links: placeLinks(board.actions, day.instructions, window),
    marks,
    markLinks,
  };
};
