import {
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";

import { formatClock } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import { layMapWindow } from "../../lib/map-layout";
import type { TimelineView } from "../../lib/view-window";
import { type BoardFrame, visibleInDay } from "../../model/board-frame";
import { zoomByKey } from "../../model/board-keys";

const KEY_STEP_RATIO = 1 / 4;
const KEY_DIRECTIONS: Partial<Record<string, number>> = {
  ArrowLeft: 1,
  ArrowRight: -1,
};

interface MiniMapProps {
  /** 바닥이 지금 보이는 곳이다. 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  /** 지도의 폭을 재기 전이면 `null`이다. */
  map: BoardFrame | null;
  isMoving: boolean;
  mapRef: Ref<HTMLDivElement>;
  windowRef: RefObject<HTMLDivElement | null>;
  measureRef: Ref<HTMLDivElement>;
  /** 창을 끄는 손잡이다. */
  windowHandlers: DOMAttributes<HTMLElement>;
  children: ReactNode;
  onViewChange: (view: TimelineView) => void;
}

export const MiniMap = ({
  frame,
  map,
  isMoving,
  mapRef,
  windowRef,
  measureRef,
  windowHandlers,
  children,
  onViewChange,
}: MiniMapProps) => {
  const pressAt = ({ clientX, target, currentTarget }: MouseEvent) => {
    if (!frame || !map || !(target instanceof Node)) return;
    if (windowRef.current?.contains(target)) return;

    const { toMs, startMs, endMs } = map.viewport.scaleOf(map.view);
    const pressedMs = toMs(
      clientX - currentTarget.getBoundingClientRect().left,
    );
    onViewChange({
      ...frame.view,
      centerMs: Math.min(Math.max(pressedMs, startMs), endMs),
    });
  };
  const pressKey = (event: KeyboardEvent) => {
    if (!frame) return;

    const zoomed = zoomByKey(event, frame);
    if (zoomed) {
      event.preventDefault();
      onViewChange(zoomed);
      return;
    }

    const direction = KEY_DIRECTIONS[event.key];
    if (!direction) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    event.preventDefault();
    const { viewport, view, viewX } = frame;
    onViewChange(viewport.panBy(view, direction * viewX * KEY_STEP_RATIO));
  };

  return (
    <div
      ref={mapRef}
      role="group"
      aria-label="하루의 지도"
      className="relative h-15 cursor-pointer overflow-clip rounded-md bg-surface"
      onClick={pressAt}
    >
      <div ref={measureRef} className="pointer-events-none absolute inset-0" />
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
