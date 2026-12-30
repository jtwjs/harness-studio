import {
  FIRST_LENGTH_MS,
  FIT_EDGE_X,
  FOLD_X,
  FULL_FLOOR_X,
  IDLE_LIMIT_MS,
  MAP_FOLD_X,
} from "../config/timeline.ts";
import {
  createViewport,
  type TimelineView,
  type Viewport,
  type ViewSides,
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
  sides: ViewSides;
}

export const frameBoard = ({
  board,
  viewX,
  centerMs,
  lengthMs = FIRST_LENGTH_MS * Math.min(1, viewX / FULL_FLOOR_X),
  sides,
}: FrameOptions): BoardFrame => {
  const viewport = createViewport({
    spans: board.actions.map(({ span }) => span),
    foldAfterMs: IDLE_LIMIT_MS,
    foldX: FOLD_X,
    viewX,
    sides,
    edgeX: FIT_EDGE_X,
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

/** 보이는 처음과 끝에서 하루를 벗어난 때를 뺀 것이다. */
export const visibleInDay = (frame: BoardFrame): TimeSpan => {
  const { startMs, endMs } = visibleSpan(frame);
  const day = frame.viewport.scaleOf(frame.view);

  return {
    startMs: Math.max(startMs, day.startMs),
    endMs: Math.min(endMs, day.endMs),
  };
};

/** 네모의 왼쪽 끝이 오른쪽 가장자리에 이보다 가까우면 보이지 않는 것으로 친다. */
const EDGE_X = 24;

/** 그 때에 시작한 네모의 왼쪽 끝이 화면 안이다. */
export const isInFrame = (
  { viewport, view, viewX }: BoardFrame,
  startMs: number,
): boolean => {
  const { toX } = viewport.scaleOf(view);
  const x = toX(startMs) - toX(view.centerMs) + viewX / 2;

  return x >= 0 && x <= viewX - EDGE_X;
};
