import {
  type PointerEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { pinchFactor } from "../lib/pinch-factor.ts";
import { stretchPicture } from "../lib/stretched-picture.ts";
import type { Hold, TimelineView } from "../lib/view-window.ts";
import { type BoardFrame, holdAt, holdOnMap } from "./board-frame.ts";

/** 이보다 적게 움직이면 누른 것이다. */
const DRAG_FROM_X = 4;
/** 가로 구르기와 핀치에는 손을 뗀 사건이 없어, 이만큼 멎으면 뗀 것으로 본다. */
const WHEEL_REST_MS = 150;

interface BoardDragOptions {
  /** 바닥의 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  /** 작은 지도다. 폭을 재기 전이면 `null`이다. */
  map: BoardFrame | null;
  /** 그려 둔 그림으로 더 보일 수 없다. */
  onRedraw: (view: TimelineView) => void;
  /** 손을 뗐다. */
  onSettle: (view: TimelineView) => void;
}

/** `dx`는 손이 오른쪽으로 옮긴 거리다. */
type Pan = (from: TimelineView, dx: number) => TimelineView;

type Motion = {
  view: TimelineView;
  /** 핀치가 붙든 때다. 옮기기만 하면 `null`이다. */
  hold: Hold | null;
};

/** 새 하루가 와서 접은 틈이 바뀌면 가운데의 때가 같아도 붙든 때의 자리가 달라진다. */
const viewOf = (
  { viewport, view: drawn }: BoardFrame,
  motion: Motion | null,
): TimelineView => {
  if (!motion) return drawn;

  return motion.hold
    ? viewport.zoomAround(motion.view, motion.hold, 1)
    : motion.view;
};

const pictureOf = (frame: BoardFrame, motion: Motion) => {
  const { viewport, view: from, viewX } = frame;

  return stretchPicture({
    viewport,
    viewX,
    from,
    to: viewOf(frame, motion),
    holdMs: motion.hold?.atMs ?? from.centerMs,
  });
};

/** `shownFrame`은 움직이는 동안의 범위이고, `picture`는 그려 둔 그림을 거기에 맞출 값이다. */
export const useBoardDrag = ({
  frame,
  map,
  onRedraw,
  onSettle,
}: BoardDragOptions) => {
  const floorRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapWindowRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<{
    x: number;
    view: TimelineView;
    isDragging: boolean;
  } | null>(null);
  const motionRef = useRef<Motion | null>(null);
  const restTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [motion, setMotion] = useState<Motion | null>(null);

  const moveTo = (drawn: BoardFrame, next: Motion) => {
    const isPinchLeft = Boolean(motionRef.current?.hold) && !next.hold;
    motionRef.current = next;
    setMotion(next);
    if (isPinchLeft || !pictureOf(drawn, next).coversFloor) onRedraw(next.view);
  };

  const stop = () => {
    clearTimeout(restTimerRef.current);
    motionRef.current = null;
    setMotion(null);
  };

  const settle = () => {
    const last = motionRef.current;
    if (!last || !frame) return;

    stop();
    onSettle(viewOf(frame, last));
  };

  const onPointerDown = ({ button, clientX }: PointerEvent<HTMLElement>) => {
    if (button !== 0 || !frame) return;

    pressRef.current = {
      x: clientX,
      view: viewOf(frame, motionRef.current),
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
    moveTo(frame, { view: pan(press.view, dx), hold: null });
  };

  const onPointerLeave = () => {
    if (!pressRef.current || pressRef.current.isDragging) return;

    pressRef.current = null;
    settle();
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

    const from = viewOf(frame, motionRef.current);
    moveTo(frame, { view: panFloor(from, -deltaX), hold: null });
  });
  const pinchBy = (deltaY: number, holdIn: (shown: BoardFrame) => Hold) => {
    if (!frame || pressRef.current) return;

    const from = viewOf(frame, motionRef.current);
    const hold = motionRef.current?.hold ?? holdIn({ ...frame, view: from });
    moveTo(frame, {
      view: frame.viewport.zoomAround(from, hold, pinchFactor(deltaY)),
      hold,
    });
  };
  const pinchFloor = useEffectEvent((deltaY: number, floorX: number) =>
    pinchBy(deltaY, (shown) => holdAt(shown, floorX)),
  );
  const pinchMap = useEffectEvent((deltaY: number, mapX: number) => {
    if (map) pinchBy(deltaY, (shown) => holdOnMap(shown, map, mapX));
  });
  const rest = useEffectEvent(() => {
    // 누른 네모를 다시 그리면 손을 뗄 때 다른 네모가 눌린다.
    if (!pressRef.current) settle();
  });
  const waitRest = useEffectEvent(() => {
    clearTimeout(restTimerRef.current);
    restTimerRef.current = setTimeout(() => rest(), WHEEL_REST_MS);
  });

  useEffect(() => {
    const floor = floorRef.current;
    if (!floor) return;

    const onWheel = (event: WheelEvent) => {
      const { ctrlKey, deltaX, deltaY, clientX } = event;
      if (!ctrlKey && Math.abs(deltaX) <= Math.abs(deltaY)) return;

      event.preventDefault();
      // 브라우저는 트랙패드의 핀치를 Ctrl을 누른 휠로 보낸다.
      if (ctrlKey) {
        pinchFloor(deltaY, clientX - floor.getBoundingClientRect().left);
      } else {
        roll(deltaX);
      }
      waitRest();
    };
    // React는 구르기를 막을 수 없는 꼴로 이어서, 브라우저의 뒤로 가기와 확대를 못 막는다.
    floor.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      clearTimeout(restTimerRef.current);
      floor.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    const mapElement = mapRef.current;
    if (!mapElement) return;

    const onWheel = (event: WheelEvent) => {
      const { ctrlKey, deltaY, clientX, target } = event;
      const isInWindow =
        target instanceof Node && mapWindowRef.current?.contains(target);
      // 벌리면 창이 좁아져, 이어지는 핀치가 창 밖에 온다.
      if (!ctrlKey || !(isInWindow || motionRef.current?.hold)) return;

      event.preventDefault();
      pinchMap(deltaY, clientX - mapElement.getBoundingClientRect().left);
      waitRest();
    };
    mapElement.addEventListener("wheel", onWheel, { passive: false });

    return () => mapElement.removeEventListener("wheel", onWheel);
  }, []);

  return {
    floorRef,
    mapRef,
    mapWindowRef,
    shownFrame: frame && { ...frame, view: viewOf(frame, motion) },
    isMoving: motion !== null,
    picture: frame && motion ? pictureOf(frame, motion) : { x: 0, scaleX: 1 },
    /** 움직이던 범위를 버린다. */
    stop,
    /** 움직이던 범위에서 멎는다. */
    settle,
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
