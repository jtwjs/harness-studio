import { DRAWN_SIDE_VIEWS } from "../config/timeline.ts";
import type { TimeScale } from "../lib/time-scale.ts";

/** 바닥의 왼쪽 끝을 0으로 본 자리다. */
export type BoardWindow = {
  workKey: string | null;
  toX: (ms: number) => number;
  /** 보이는 창에 걸친다. */
  isVisible: (x: number, widthX: number) => boolean;
  /** 보이는 창이나 그 양옆에 그려 두는 폭에 걸친다. */
  isNear: (x: number, widthX: number) => boolean;
};

interface BoardWindowOptions {
  scale: TimeScale;
  centerMs: number;
  viewX: number;
  workKey: string | null;
}

export const openWindow = ({
  scale,
  centerMs,
  viewX,
  workKey,
}: BoardWindowOptions): BoardWindow & { leftX: number } => {
  const leftX = scale.toX(centerMs) - viewX / 2;
  const sideX = DRAWN_SIDE_VIEWS * viewX;

  return {
    workKey,
    leftX,
    toX: (ms) => scale.toX(ms) - leftX,
    isVisible: (x, widthX) => x + widthX > 0 && x < viewX,
    isNear: (x, widthX) => x + widthX > -sideX && x < viewX + sideX,
  };
};
