import {
  DEFAULT_LENGTH_MS,
  FIT_EDGE_X,
  FOLD_X,
  FULL_FLOOR_X,
  IDLE_LIMIT_MS,
  MAP_FOLD_X,
  RUNNING_TEXT_X,
  SEAM_X,
} from "../config/timeline.ts";
import {
  createViewport,
  type Hold,
  type TimelineView,
  type Viewport,
  type ViewSides,
} from "../lib/view-window.ts";
import type { TimeSpan } from "../lib/time-scale.ts";
import type { DayBoard } from "./day-board.ts";
import type { OpenedView } from "./opened-view.ts";
import type { NextDay } from "./work-days.ts";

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
  opened: OpenedView;
  /** 끌거나 확대한 범위다. 하지 않았으면 `null`이다. */
  draggedView: TimelineView | null;
  /** 주소에 길이가 없으면 `undefined`다. */
  lengthMs: number | undefined;
  nextDays: NextDay[];
  /** 고른 작업이 지금 도는 중이다. 모든 작업을 골랐으면 거짓이다. */
  isRunning: boolean;
}

/** 고른 작업을 폭에 맞출 때 양옆에 남길 폭이다. */
const fitSides = (nextDays: NextDay[], isRunning: boolean): ViewSides => {
  const hasSeam = (at: NextDay["side"]) =>
    nextDays.some(({ side }) => side === at);

  return {
    beforeX: hasSeam("before") ? SEAM_X : 0,
    afterX: Math.max(
      hasSeam("after") ? SEAM_X : 0,
      isRunning ? RUNNING_TEXT_X : 0,
    ),
  };
};

export const frameBoard = ({
  board,
  viewX,
  opened: { centerMs, range },
  draggedView,
  lengthMs = DEFAULT_LENGTH_MS * Math.min(1, viewX / FULL_FLOOR_X),
  nextDays,
  isRunning,
}: FrameOptions): BoardFrame => {
  const viewportWith = (isTextShown: boolean) =>
    createViewport({
      spans: board.actions.map(({ span }) => span),
      foldAfterMs: IDLE_LIMIT_MS,
      foldX: FOLD_X,
      viewX,
      sides: fitSides(nextDays, isTextShown),
      edgeX: FIT_EDGE_X,
    });
  const viewport = viewportWith(isRunning);

  const view = range
    ? viewportWith(range.isRunning).fitRange(range)
    : viewport.openAt(centerMs, lengthMs);

  return {
    viewport,
    view:
      draggedView === null
        ? view
        : viewport.openAt(draggedView.centerMs, viewport.lengthMs(draggedView)),
    viewX,
  };
};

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

export const visibleInDay = (frame: BoardFrame): TimeSpan => {
  const { startMs, endMs } = visibleSpan(frame);
  const day = frame.viewport.scaleOf(frame.view);

  return {
    startMs: Math.max(startMs, day.startMs),
    endMs: Math.min(endMs, day.endMs),
  };
};

/** `floorX`는 바닥의 왼쪽 끝에서 잰 자리다. */
export const holdAt = (
  { viewport, view, viewX }: BoardFrame,
  floorX: number,
): Hold => {
  const { toX, toMs } = viewport.scaleOf(view);
  const x = floorX - viewX / 2;

  return { atMs: toMs(toX(view.centerMs) + x), x };
};

/** `mapX`는 지도의 왼쪽 끝에서 잰 자리다. 가리킨 때가 바닥에 안 보이면 바닥의 가까운 끝을 붙든다. */
export const holdOnMap = (
  shown: BoardFrame,
  map: BoardFrame,
  mapX: number,
): Hold => {
  const { toX } = shown.viewport.scaleOf(shown.view);
  const pointedMs = map.viewport.scaleOf(map.view).toMs(mapX);
  const floorX = toX(pointedMs) - toX(shown.view.centerMs) + shown.viewX / 2;

  return holdAt(shown, Math.min(Math.max(floorX, 0), shown.viewX));
};

/** 네모의 왼쪽 끝이 오른쪽 가장자리에 이보다 가까우면 보이지 않는 것으로 친다. */
const EDGE_X = 24;

/** 그 때에 시작한 네모의 왼쪽 끝이고, 화면의 왼쪽 끝이 0이다. */
const blockX = ({ viewport, view, viewX }: BoardFrame, startMs: number) => {
  const { toX } = viewport.scaleOf(view);

  return toX(startMs) - toX(view.centerMs) + viewX / 2;
};

/** 그 때에 시작한 네모의 왼쪽 끝이 화면 안이다. */
export const isInFrame = (frame: BoardFrame, startMs: number): boolean => {
  const x = blockX(frame, startMs);

  return x >= 0 && x <= frame.viewX - EDGE_X;
};

/** 그 때에 시작한 네모가 화면 밖이면 가까운 끝에 보일 만큼만 옮긴다. */
export const bringIntoFrame = (
  frame: BoardFrame,
  startMs: number,
): BoardFrame => {
  if (isInFrame(frame, startMs)) return frame;

  const x = blockX(frame, startMs);
  const shownX = x < 0 ? FIT_EDGE_X : frame.viewX - EDGE_X - FIT_EDGE_X;

  return {
    ...frame,
    view: frame.viewport.panBy(frame.view, shownX - x),
  };
};
