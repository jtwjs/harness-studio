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

import { FLOOR_ID } from "../../config/timeline";
import { blockId } from "../../lib/block-id";
import type { LaneStack } from "../../lib/lane-stack";
import type { TimelineView } from "../../lib/view-window";
import type { BoardFrame } from "../../model/board-frame";
import { isMoveKey, zoomByKey } from "../../model/board-keys";
import type { LaneCounts } from "../../model/stage-lanes";
import { useBoardDrag } from "../../model/use-board-drag";
import { type FollowedWork, useFollowEnd } from "../../model/use-follow-end";
import { useLitWork } from "../../model/use-lit-work";
import { DayRows } from "../day-rows";
import { MiniMap } from "../mini-map";
import { StageLanes } from "../stage-lanes";

interface MovingBoardProps {
  deviceCounts: ReactNode;
  /** `shown`은 움직이는 동안의 범위다. 그 범위는 `changeView`에 넘긴 함수에서 바꾼다. */
  controls: (
    shown: BoardFrame,
    changeView: (change: () => void) => void,
  ) => ReactNode;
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
  currentWork: string | null;
  followed: FollowedWork;
  scrollerRef: Ref<HTMLDivElement>;
  measureRef: Ref<HTMLDivElement>;
  measureMapRef: Ref<HTMLDivElement>;
  ruler: ReactNode;
  /** 끌어도 옮기지 않는다. */
  backdrop: ReactNode;
  /** 끌면 다시 그리지 않고 옮긴다. */
  children: ReactNode;
  mapPicture: ReactNode;
  onRedraw: (view: TimelineView) => void;
  onSettle: (view: TimelineView) => void;
  onMoveKey: (key: string, shown: BoardFrame) => void;
  onOpenKey: (shown: BoardFrame) => void;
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
  const {
    floorRef,
    mapRef,
    mapWindowRef,
    shownFrame,
    isMoving,
    picture,
    stop,
    settle,
    floorHandlers,
    windowHandlers,
  } = useBoardDrag({ frame, map, onRedraw, onSettle });
  const changeView = (change: () => void) => {
    stop();
    change();
  };
  const showView = (view: TimelineView) => changeView(() => onSettle(view));
  const showCenter = (centerMs: number) =>
    shownFrame && showView({ ...shownFrame.view, centerMs });
  const { lastMs, newCount } = useFollowEnd({
    work: followed,
    frame: shownFrame,
    isMoving,
    onFollow: showCenter,
  });
  useLitWork({
    floorRef,
    drawn: children,
    isOn: followed.workKey === null,
    focusedWork: isKeyed ? currentWork : null,
  });
  const stretched = {
    // 때의 눈금은 세로 스크롤 막대만큼 바닥보다 넓을 수 있다.
    transformOrigin: `${(frame?.viewX ?? 0) / 2}px 0`,
    transform: `translateX(${picture.x}px) scaleX(${picture.scaleX})`,
  };

  const showEnd = () => {
    // 누르면 단추가 사라져 초점을 잃는다.
    floorRef.current?.focus({ preventScroll: true });
    showCenter(lastMs);
  };
  const pressKey = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;

    const zoomed = shownFrame && zoomByKey(event, shownFrame);
    if (zoomed) {
      event.preventDefault();
      showView(zoomed);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const isMove = isMoveKey(event.key);
    if (!isMove && event.key !== "Enter") return;

    event.preventDefault();
    setIsKeyed(true);
    if (!shownFrame) return;

    settle();
    if (isMove) onMoveKey(event.key, shownFrame);
    else onOpenKey(shownFrame);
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
      controls={shownFrame && controls(shownFrame, changeView)}
      panel={panel}
      notes={notes}
      map={
        <MiniMap
          frame={shownFrame}
          map={map}
          isMoving={isMoving}
          mapRef={mapRef}
          windowRef={mapWindowRef}
          measureRef={measureMapRef}
          windowHandlers={windowHandlers}
          onViewChange={showView}
        >
          {mapPicture}
        </MiniMap>
      }
    >
      <StageLanes
        stack={stack}
        counts={counts}
        scrollerRef={scrollerRef}
        ruler={
          <>
            <div className="absolute inset-0" style={stretched}>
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
          <div ref={measureRef} className="absolute inset-0" style={stretched}>
            {children}
          </div>
          {isMoving && shownFrame && (
            <div className="pointer-events-none sticky top-2 flex justify-center">
              <span className="rounded-xl border border-line-strong bg-surface-overlay px-3 py-2 text-value-small font-semibold text-ink">
                {formatClock(shownFrame.view.centerMs)}
              </span>
            </div>
          )}
        </div>
      </StageLanes>
    </DayRows>
  );
};
