import type { ReactNode, Ref } from "react";

import { formatClock } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import type { LaneStack } from "../../lib/lane-stack";
import type { BoardFrame } from "../../model/board-frame";
import type { LaneCounts } from "../../model/stage-lanes";
import { useBoardDrag } from "../../model/use-board-drag";
import { StageLanes } from "../stage-lanes";

interface MovingLanesProps {
  stack: LaneStack;
  counts: LaneCounts;
  /** 바닥의 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  floorLabel: string;
  scrollerRef: Ref<HTMLDivElement>;
  /** 폭을 잴 자리에 붙인다. */
  measureRef: Ref<HTMLDivElement>;
  ruler: ReactNode;
  /** 끌어도 옮기지 않는다. */
  backdrop: ReactNode;
  /** 끌면 다시 그리지 않고 옮긴다. */
  children: ReactNode;
  onRedraw: (centerMs: number) => void;
  onSettle: (centerMs: number) => void;
}

export const MovingLanes = ({
  stack,
  counts,
  frame,
  floorLabel,
  scrollerRef,
  measureRef,
  ruler,
  backdrop,
  children,
  onRedraw,
  onSettle,
}: MovingLanesProps) => {
  const { floorRef, centerMs, shiftX, floorHandlers } = useBoardDrag({
    frame,
    onRedraw,
    onSettle,
  });
  const isMoving = centerMs !== null;
  const shifted = { transform: `translateX(${shiftX}px)` };

  return (
    <StageLanes
      stack={stack}
      counts={counts}
      scrollerRef={scrollerRef}
      ruler={
        <div className="absolute inset-0" style={shifted}>
          {ruler}
        </div>
      }
    >
      <div
        ref={floorRef}
        role="group"
        aria-label={floorLabel}
        className={cn(
          "absolute inset-0 touch-pan-y overflow-clip select-none",
          isMoving ? "cursor-grabbing **:cursor-grabbing" : "cursor-grab",
        )}
        {...floorHandlers}
      >
        {backdrop}
        <div ref={measureRef} className="absolute inset-0" style={shifted}>
          {children}
        </div>
        {isMoving && (
          <div className="pointer-events-none sticky top-2 flex justify-center">
            <span className="rounded-xl border border-line-strong bg-surface-overlay px-3 py-2 text-value-small font-semibold text-ink">
              {formatClock(centerMs)}
            </span>
          </div>
        )}
      </div>
    </StageLanes>
  );
};
