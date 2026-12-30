import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useState,
} from "react";

import { formatClock } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";

import { blockId, FLOOR_ID } from "../../lib/block-id";
import type { LaneStack } from "../../lib/lane-stack";
import type { BoardFrame } from "../../model/board-frame";
import { isMoveKey } from "../../model/board-keys";
import type { LaneCounts } from "../../model/stage-lanes";
import { useBoardDrag } from "../../model/use-board-drag";
import { type FollowedWork, useFollowEnd } from "../../model/use-follow-end";
import { useLitWork } from "../../model/use-lit-work";
import { DayRows } from "../day-frame";
import { MapPlace, MiniMap } from "../mini-map";
import { StageLanes } from "../stage-lanes";

interface MovingBoardProps {
  deviceCounts: ReactNode;
  controls: ReactNode;
  /** 바닥의 바로 위에 둔다. */
  panel: ReactNode;
  /** 바닥의 아래 줄에서 작은 지도의 앞에 둔다. */
  notes: ReactNode;
  stack: LaneStack;
  counts: LaneCounts;
  /** 바닥의 폭을 재기 전이면 `null`이다. */
  frame: BoardFrame | null;
  /** 작은 지도의 폭을 재기 전이면 `null`이다. */
  map: BoardFrame | null;
  floorLabel: string;
  /** 바닥에 초점이 있을 때 읽을 행동이다. */
  currentCall: string | undefined;
  /** `currentCall`의 작업이다. */
  currentWork: string | null;
  followed: FollowedWork;
  scrollerRef: Ref<HTMLDivElement>;
  /** 폭을 잴 자리에 붙인다. */
  measureRef: Ref<HTMLDivElement>;
  /** 작은 지도의 폭을 잴 자리에 붙인다. */
  measureMapRef: Ref<HTMLDivElement>;
  ruler: ReactNode;
  /** 끌어도 옮기지 않는다. */
  backdrop: ReactNode;
  /** 끌면 다시 그리지 않고 옮긴다. */
  children: ReactNode;
  mapPicture: ReactNode;
  onRedraw: (centerMs: number) => void;
  onSettle: (centerMs: number) => void;
  /** 화살표를 눌렀다. */
  onMoveKey: (key: string) => void;
  /** Enter를 눌렀다. */
  onOpenKey: () => void;
}

export const MovingBoard = ({
  deviceCounts,
  controls,
  panel,
  notes,
  stack,
  counts,
  frame,
  map,
  floorLabel,
  currentCall,
  currentWork,
  followed,
  scrollerRef,
  measureRef,
  measureMapRef,
  ruler,
  backdrop,
  children,
  mapPicture,
  onRedraw,
  onSettle,
  onMoveKey,
  onOpenKey,
}: MovingBoardProps) => {
  /** 키로 다루는 중이면 지금 행동에 초점 테를 보인다. */
  const [isKeyed, setIsKeyed] = useState(false);
  const { floorRef, centerMs, shiftX, floorHandlers, windowHandlers } =
    useBoardDrag({
      frame,
      map,
      onRedraw,
      onSettle,
    });
  const isMoving = centerMs !== null;
  const shownFrame =
    frame && isMoving ? { ...frame, view: { ...frame.view, centerMs } } : frame;
  const { lastMs, newCount } = useFollowEnd({
    work: followed,
    frame: shownFrame,
    isMoving,
    onFollow: onSettle,
  });
  useLitWork({
    floorRef,
    drawn: children,
    isOn: followed.workKey === null,
    focusedWork: isKeyed ? currentWork : null,
  });
  const shifted = { transform: `translateX(${shiftX}px)` };

  const showEnd = () => {
    // 누르면 단추가 사라져 초점을 잃는다.
    floorRef.current?.focus({ preventScroll: true });
    onSettle(lastMs);
  };
  const pressKey = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const isMove = isMoveKey(event.key);
    if (!isMove && event.key !== "Enter") return;

    event.preventDefault();
    setIsKeyed(true);
    if (isMove) onMoveKey(event.key);
    else onOpenKey();
  };
  // 누른 네모가 초점을 가져가면 바닥이 초점 자리 하나로 남지 못한다.
  const keepFocus = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    setIsKeyed(false);
  };

  return (
    <DayRows
      deviceCounts={deviceCounts}
      controls={controls}
      panel={panel}
      footer={
        <>
          {notes}
          <MapPlace>
            <MiniMap
              frame={shownFrame}
              map={map}
              isMoving={isMoving}
              measureRef={measureMapRef}
              windowHandlers={windowHandlers}
              onSettle={onSettle}
            >
              {mapPicture}
            </MiniMap>
          </MapPlace>
        </>
      }
    >
      <StageLanes
        stack={stack}
        counts={counts}
        scrollerRef={scrollerRef}
        ruler={
          <>
            <div className="absolute inset-0" style={shifted}>
              {ruler}
            </div>
            {newCount > 0 && (
              <Button
                onClick={showEnd}
                className="absolute inset-y-0.5 right-1 h-auto bg-surface-overlay px-2 text-label focus-inset"
              >
                {`새 행동 ${newCount}개`}
              </Button>
            )}
          </>
        }
      >
        <div
          ref={floorRef}
          id={FLOOR_ID}
          role="group"
          tabIndex={0}
          aria-label={floorLabel}
          aria-activedescendant={
            currentCall === undefined ? undefined : blockId(currentCall)
          }
          data-keyed={isKeyed || undefined}
          className={cn(
            "absolute inset-0 touch-pan-y overflow-clip outline-none select-none",
            isMoving ? "cursor-grabbing **:cursor-grabbing" : "cursor-grab",
          )}
          {...floorHandlers}
          onMouseDown={keepFocus}
          onFocus={({ currentTarget }) =>
            setIsKeyed(currentTarget.matches(":focus-visible"))
          }
          onBlur={() => setIsKeyed(false)}
          onKeyDown={pressKey}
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
    </DayRows>
  );
};
