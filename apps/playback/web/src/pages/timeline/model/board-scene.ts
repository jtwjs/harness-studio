import { formatLength } from "@/entities/day";
import type { DayResponse } from "@/shared/api";

import { placeTicks, type TimeTick } from "../lib/time-ticks.ts";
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
import type { BoardFrame } from "./board-frame.ts";
import type { DayBoard } from "./day-board.ts";

const FLAG_TEXT_X = 48;

/** 주소에 담으며 생긴 밀리초의 오차로 앞의 분을 쓰지 않게 한다. */
const wholeSecond = (ms: number) => Math.round(ms / 1000) * 1000;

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
  /** 보이는 처음과 끝이다. */
  startMs: number;
  endMs: number;
  /** 보이는 때에 접은 틈이 걸친다. */
  hasFoldInView: boolean;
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
  frame: BoardFrame;
  workKey: string | null;
  selectedCall: string | undefined;
}

export const placeScene = ({
  day,
  board,
  frame: { viewport, view, viewX },
  workKey,
  selectedCall,
}: SceneOptions): BoardScene => {
  const scale = viewport.scaleOf(view);
  const window = openWindow({
    scale,
    centerMs: view.centerMs,
    viewX,
    workKey,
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
      isDim: workKey !== null && work !== workKey,
    }))
    .toSorted((one, other) => one.x - other.x);

  const folds = scale.folds.map(({ startMs, endMs }) => {
    const x = window.toX(startMs);

    return {
      startMs,
      length: formatLength(endMs - startMs),
      x,
      widthX: window.toX(endMs) - x,
    };
  });

  return {
    startMs: wholeSecond(scale.toMs(window.leftX)),
    endMs: wholeSecond(scale.toMs(window.leftX + viewX)),
    hasFoldInView: folds.some(({ x, widthX }) => window.isVisible(x, widthX)),
    ticks: placeTicks({
      scale,
      minuteX: view.minuteX,
      fromX: window.leftX - viewX,
      toX: window.leftX + 2 * viewX,
    }).map((tick) => ({ ...tick, x: tick.x - window.leftX })),
    folds: folds.filter(({ x, widthX }) => window.isNear(x, widthX)),
    flags: flags
      .map((flag, index) => ({
        ...flag,
        hasText: (flags[index + 1]?.x ?? Infinity) - flag.x >= FLAG_TEXT_X,
      }))
      .filter(({ x }) => window.isNear(x, FLAG_TEXT_X)),
    blocks: placeBlocks(board.actions, day.works, window, selectedCall),
    links: placeLinks(board.actions, day.instructions, window),
    marks,
    markLinks,
  };
};
