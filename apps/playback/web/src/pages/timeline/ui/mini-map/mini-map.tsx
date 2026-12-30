import {
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useRef,
} from "react";

import { formatClock } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import { layMapWindow } from "../../lib/map-layout";
import { type BoardFrame, visibleInDay } from "../../model/board-frame";

/** 화살표 하나에 바닥의 폭을 이만큼 옮긴다. */
const KEY_STEP = 1 / 4;
const KEY_DIRECTIONS: Partial<Record<string, number>> = {
  ArrowLeft: 1,
  ArrowRight: -1,
};

export const MapPlace = ({ children }: { children: ReactNode }) => (
  <div className="w-full min-w-0 py-1.75 @one-row:ml-auto @one-row:w-auto @one-row:max-w-140 @one-row:flex-1">
    {children}
  </div>
);

interface MiniMapProps {
  /** 바닥이 지금 보이는 곳이다. 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  /** 지도의 폭을 재기 전이면 `null`이다. */
  map: BoardFrame | null;
  isMoving: boolean;
  /** 폭을 잴 자리에 붙인다. */
  measureRef: Ref<HTMLDivElement>;
  /** 창을 끄는 손잡이다. */
  windowHandlers: DOMAttributes<HTMLElement>;
  children: ReactNode;
  onSettle: (centerMs: number) => void;
}

export const MiniMap = ({
  frame,
  map,
  isMoving,
  measureRef,
  windowHandlers,
  children,
  onSettle,
}: MiniMapProps) => {
  const windowRef = useRef<HTMLDivElement>(null);

  const pressAt = ({ clientX, target, currentTarget }: MouseEvent) => {
    if (!map || !(target instanceof Node)) return;
    if (windowRef.current?.contains(target)) return;

    const { toMs, startMs, endMs } = map.viewport.scaleOf(map.view);
    const pressedMs = toMs(
      clientX - currentTarget.getBoundingClientRect().left,
    );
    onSettle(Math.min(Math.max(pressedMs, startMs), endMs));
  };
  const pressKey = (event: KeyboardEvent) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (!frame || !direction) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    event.preventDefault();
    const { viewport, view, viewX } = frame;
    onSettle(viewport.panBy(view, direction * viewX * KEY_STEP).centerMs);
  };

  return (
    <div
      ref={measureRef}
      role="group"
      aria-label="하루의 지도"
      className="relative h-15 cursor-pointer overflow-clip rounded-md bg-surface"
      onClick={pressAt}
    >
      {frame && map && (
        <MapWindow
          ref={windowRef}
          frame={frame}
          map={map}
          isMoving={isMoving}
          handlers={{ ...windowHandlers, onKeyDown: pressKey }}
        >
          {children}
        </MapWindow>
      )}
      <span className="pointer-events-none absolute inset-0 rounded-md border border-line-control" />
    </div>
  );
};

interface MapWindowProps {
  ref: Ref<HTMLDivElement>;
  frame: BoardFrame;
  map: BoardFrame;
  isMoving: boolean;
  handlers: DOMAttributes<HTMLElement>;
  /** 창의 바탕과 테 사이에 그린다. */
  children: ReactNode;
}

const MapWindow = ({
  ref,
  frame,
  map,
  isMoving,
  handlers,
  children,
}: MapWindowProps) => {
  const { startMs, endMs } = visibleInDay(frame);
  const { x, widthX } = layMapWindow({
    map: map.viewport.scaleOf(map.view),
    floor: frame.viewport.scaleOf(frame.view),
    centerMs: frame.view.centerMs,
    viewX: frame.viewX,
    mapX: map.viewX,
  });
  const place = { left: x, width: widthX };

  return (
    <>
      <span className="absolute inset-y-0 bg-accent-soft" style={place} />
      {children}
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="보는 때"
        aria-valuemin={0}
        aria-valuemax={Math.round(map.viewX)}
        aria-valuenow={Math.round(x + widthX / 2)}
        aria-valuetext={`${formatClock(startMs)}부터 ${formatClock(endMs)}까지`}
        className={cn(
          "absolute inset-y-0 z-1 touch-none border-accent-ink focus-inset before:absolute before:-inset-x-2 before:inset-y-0",
          isMoving ? "cursor-grabbing border-2" : "cursor-grab border",
        )}
        style={place}
        {...handlers}
      />
    </>
  );
};
