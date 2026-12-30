import { SEAM_X } from "../config/timeline.ts";
import type { TimeSpan } from "../lib/time-scale.ts";
import type { BoardWindow } from "./board-window.ts";
import type { NextDay } from "./work-days.ts";

/** 고른 작업이 앞이나 뒤의 날로 이어지는 칸이다. */
export type BoardSeam = {
  next: NextDay;
  x: number;
  widthX: number;
  /** 보이는 창에 걸친다. */
  isVisible: boolean;
};

/** `span`은 고른 작업의 이 날 첫 네모의 처음과 마지막 네모의 끝이다. */
export const placeSeams = (
  nextDays: NextDay[],
  span: TimeSpan,
  window: BoardWindow,
): BoardSeam[] =>
  nextDays
    .map((next) => {
      const x =
        next.side === "before"
          ? window.toX(span.startMs) - SEAM_X
          : window.toX(span.endMs);

      return {
        next,
        x,
        widthX: SEAM_X,
        isVisible: window.isVisible(x, SEAM_X),
      };
    })
    .filter(({ x, widthX }) => window.isNear(x, widthX));

/** 고른 작업을 폭에 맞출 때 양옆에 남길 폭이다. */
export const seamSides = (nextDays: NextDay[]) => ({
  beforeX: nextDays.some(({ side }) => side === "before") ? SEAM_X : 0,
  afterX: nextDays.some(({ side }) => side === "after") ? SEAM_X : 0,
});
