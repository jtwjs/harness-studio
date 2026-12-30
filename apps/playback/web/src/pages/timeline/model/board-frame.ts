import {
  FIRST_LENGTH_MS,
  FOLD_X,
  FULL_FLOOR_X,
  IDLE_LIMIT_MS,
  MAP_FOLD_X,
} from "../config/timeline.ts";
import {
  createViewport,
  type TimelineView,
  type Viewport,
} from "../lib/view-window.ts";
import type { TimeSpan } from "../lib/time-scale.ts";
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

/** 하루 전체를 작은 지도의 폭에 맞춘다. */
export const frameMap = (board: DayBoard, viewX: number): BoardFrame => {
  const viewport = createViewport({
    spans: board.actions.map(({ span }) => span),
    foldAfterMs: IDLE_LIMIT_MS,
    foldX: MAP_FOLD_X,
    viewX,
  });

  return { viewport, view: viewport.fitDay(), viewX };
};

/** 주소에 담으며 생긴 밀리초의 오차로 앞의 분을 쓰지 않게 한다. */
const wholeSecond = (ms: number) => Math.round(ms / 1000) * 1000;

/** 보이는 처음과 끝이다. */
export const visibleSpan = ({
  viewport,
  view,
  viewX,
}: BoardFrame): TimeSpan => {
  const { toX, toMs } = viewport.scaleOf(view);
  const centerX = toX(view.centerMs);

  return {
    startMs: wholeSecond(toMs(centerX - viewX / 2)),
    endMs: wholeSecond(toMs(centerX + viewX / 2)),
  };
};
