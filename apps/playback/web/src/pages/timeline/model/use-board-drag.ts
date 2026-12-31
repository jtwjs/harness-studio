import {
  type PointerEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import type { TimelineView } from "../lib/view-window.ts";
import type { BoardFrame } from "./board-frame.ts";

/** 이보다 적게 움직이면 누른 것이다. */
const DRAG_FROM_X = 4;
/** 가로 구르기에는 손을 뗀 사건이 없어, 이만큼 멎으면 뗀 것으로 본다. */
const WHEEL_REST_MS = 150;

interface BoardDragOptions {
  /** 바닥의 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  /** 작은 지도다. 폭을 재기 전이면 `null`이다. */
  map: BoardFrame | null;
  /** 그려 둔 범위의 밖으로 나갔다. */
  onRedraw: (centerMs: number) => void;
  /** 손을 뗐다. */
  onSettle: (centerMs: number) => void;
}

/** `dx`는 손이 오른쪽으로 옮긴 거리다. */
type Pan = (from: TimelineView, dx: number) => TimelineView;

/** `centerMs`는 옮기는 중이 아니면 `null`이다. `shiftX`는 그려 둔 것을 옮길 거리다. */
export const useBoardDrag = ({
  frame,
  map,
  onRedraw,
  onSettle,
}: BoardDragOptions) => {
  const floorRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<{
    x: number;
    view: TimelineView;
    isDragging: boolean;
  } | null>(null);
  const movedRef = useRef<TimelineView | null>(null);
  const [moved, setMoved] = useState<TimelineView | null>(null);

  const moveTo = (
    { viewport, view, viewX }: BoardFrame,
    next: TimelineView,
  ) => {
    movedRef.current = next;
    setMoved(next);
    if (Math.abs(viewport.shiftX(view, next)) >= viewX) onRedraw(next.centerMs);
  };

  const settle = () => {
    const last = movedRef.current;
    if (!last) return;

    movedRef.current = null;
    setMoved(null);
    onSettle(last.centerMs);
  };

  const onPointerDown = ({ button, clientX }: PointerEvent<HTMLElement>) => {
    if (button !== 0 || !frame) return;

    pressRef.current = {
      x: clientX,
      view: movedRef.current ?? frame.view,
      isDragging: false,
    };
  };

  const dragBy = (
    { clientX, pointerId, currentTarget }: PointerEvent<HTMLElement>,
    pan: Pan,
  ) => {
    const press = pressRef.current;
    if (!press || !frame) return;

    const dx = clientX - press.x;
    if (!press.isDragging) {
      if (Math.abs(dx) < DRAG_FROM_X) return;

      press.isDragging = true;
      currentTarget.setPointerCapture(pointerId);
    }
    moveTo(frame, pan(press.view, dx));
  };

  const onPointerLeave = () => {
    if (!pressRef.current?.isDragging) pressRef.current = null;
  };

  const onRelease = () => {
    pressRef.current = null;
    settle();
  };

  const panFloor: Pan = (from, dx) =>
    frame ? frame.viewport.panBy(from, dx) : from;
  const panMap: Pan = (from, dx) =>
    map
      ? {
          ...from,
          centerMs: map.viewport.panBy(
            { ...map.view, centerMs: from.centerMs },
            -dx,
          ).centerMs,
        }
      : from;

  const roll = useEffectEvent((deltaX: number) => {
    if (!frame) return;

    moveTo(frame, panFloor(movedRef.current ?? frame.view, -deltaX));
  });
  const rest = useEffectEvent(settle);

  useEffect(() => {
    const floor = floorRef.current;
    if (!floor) return;

    let restTimer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;

      event.preventDefault();
      roll(event.deltaX);
      clearTimeout(restTimer);
      restTimer = setTimeout(() => rest(), WHEEL_REST_MS);
    };
    // React는 구르기를 막을 수 없는 꼴로 이어서, 브라우저의 뒤로 가기를 못 막는다.
    floor.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      clearTimeout(restTimer);
      floor.removeEventListener("wheel", onWheel);
    };
  }, []);

  return {
    floorRef,
    centerMs: moved?.centerMs ?? null,
    shiftX: frame && moved ? frame.viewport.shiftX(frame.view, moved) : 0,
    floorHandlers: {
      onPointerDown,
      onPointerMove: (event: PointerEvent<HTMLElement>) =>
        dragBy(event, panFloor),
      onPointerLeave,
      onPointerUp: onRelease,
      onPointerCancel: onRelease,
    },
    windowHandlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        onPointerDown(event);
        // 창은 좁아서, 끌기로 보기 전에 손이 밖으로 나갈 수 있다.
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) =>
        dragBy(event, panMap),
      onPointerUp: onRelease,
      onPointerCancel: onRelease,
    },
  };
};
