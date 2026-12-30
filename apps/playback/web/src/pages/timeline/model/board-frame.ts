import {
  FIRST_LENGTH_MS,
  FOLD_X,
  FULL_FLOOR_X,
  IDLE_LIMIT_MS,
} from "../config/timeline.ts";
import {
  createViewport,
  type TimelineView,
  type Viewport,
} from "../lib/view-window.ts";
import type { DayBoard } from "./day-board.ts";

/** 바닥이 지금 보이는 때와 확대다. */
export type BoardFrame = {
  viewport: Viewport;
  view: TimelineView;
  /** 바닥의 폭이다. 0보다 크다. */
  viewX: number;
};

interface FrameOptions {
  board: DayBoard;
  viewX: number;
  centerMs: number;
  /** 주소에 길이가 없으면 `undefined`다. */
  lengthMs: number | undefined;
}

export const frameBoard = ({
  board,
  viewX,
  centerMs,
  lengthMs = FIRST_LENGTH_MS * Math.min(1, viewX / FULL_FLOOR_X),
}: FrameOptions): BoardFrame => {
  const viewport = createViewport({
    spans: board.actions.map(({ span }) => span),
    foldAfterMs: IDLE_LIMIT_MS,
    foldX: FOLD_X,
    viewX,
  });

  return { viewport, view: viewport.openAt(centerMs, lengthMs), viewX };
};
