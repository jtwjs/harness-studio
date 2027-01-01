import { DRAWN_SIDE_VIEWS } from "../config/timeline.ts";
import type { TimelineView, Viewport } from "./view-window.ts";

interface StretchOptions {
  viewport: Viewport;
  /** 바닥의 폭이다. */
  viewX: number;
  /** 그림을 그려 둔 범위다. */
  from: TimelineView;
  to: TimelineView;
  /** 늘린 그림과 새로 그릴 그림에서 같은 자리에 둘 때다. */
  holdMs: number;
}

/** 바닥의 가운데를 중심으로 `scaleX`만큼 늘린 다음 `x`만큼 옮긴다. */
export type StretchedPicture = {
  x: number;
  scaleX: number;
  /** 그림의 끝이 바닥의 끝과 딱 맞으면 거짓이다. */
  coversFloor: boolean;
};

/** 늘리기 전에 바닥만 하던 부분이 늘린 뒤 차지하는 자리다. `leftX`는 바닥의 왼쪽 끝에서 잰다. */
export const stretchedFloor = (
  viewX: number,
  { x, scaleX }: Pick<StretchedPicture, "x" | "scaleX">,
) => ({ leftX: x + ((1 - scaleX) * viewX) / 2, widthX: scaleX * viewX });

export const stretchPicture = ({
  viewport,
  viewX,
  from,
  to,
  holdMs,
}: StretchOptions): StretchedPicture => {
  const holdXIn = (view: TimelineView) => {
    const { toX } = viewport.scaleOf(view);

    return toX(holdMs) - toX(view.centerMs);
  };
  const scaleX = to.minuteX / from.minuteX;
  const x = holdXIn(to) - scaleX * holdXIn(from);
  const halfPictureX = scaleX * (0.5 + DRAWN_SIDE_VIEWS) * viewX;

  return { x, scaleX, coversFloor: halfPictureX - Math.abs(x) > viewX / 2 };
};
