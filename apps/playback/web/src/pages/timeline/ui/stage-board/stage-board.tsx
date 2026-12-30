import { type ReactNode, useState } from "react";

import { formatClock } from "@/entities/day";
import type { DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/model/element-width";

import { STAGE_TONES, UNRECORDED_TONE } from "../../config/stage-tones";
import type { LaneStack } from "../../lib/lane-stack";
import type { TimelineView } from "../../lib/view-window";
import { frameBoard, frameMap, isInFrame } from "../../model/board-frame";
import {
  type BoardFlag,
  type BoardFold,
  type BoardScene,
  type RunningEnd,
  placeScene,
} from "../../model/board-scene";
import { type BoardAction, layDay, nearestAction } from "../../model/day-board";
import { moveBy } from "../../model/board-keys";
import { listWorks } from "../../model/day-works";
import { placeMap } from "../../model/map-scene";
import { countLanes, STAGE_LANES } from "../../model/stage-lanes";
import { ALL_WORKS, type TimelineSearch } from "../../model/timeline-search";
import { useCurrentAction } from "../../model/use-current-action";
import { useKeptLength } from "../../model/use-kept-length";
import { useOpenedScroll } from "../../model/use-opened-scroll";
import { useOpenedView } from "../../model/use-opened-view";
import { ActionBlock } from "../action-block";
import { ActionLines } from "../action-lines";
import { BlockMark } from "../block-mark";
import { BoardLegend } from "../board-legend";
import { HookBlocks } from "../hook-blocks";
import { MarkLines } from "../mark-lines";
import { MapPicture } from "../mini-map";
import { MovingBoard } from "../moving-board";
import { TimeRuler } from "../time-ruler";
import { WorkPicker } from "../work-picker";
import { ZoomControl } from "../zoom-control";

interface StageBoardProps {
  day: DayResponse;
  search: TimelineSearch;
  /** 바닥의 아래 줄에서 읽는 법의 뒤에 둔다. */
  notice: ReactNode;
  onViewChange: (view: Omit<TimelineSearch, "day">) => void;
}

export const StageBoard = ({
  day,
  search,
  notice,
  onViewChange,
}: StageBoardProps) => {
  /** 끌어 옮긴 때다. 주소가 `fromAt`에서 바뀌면 버리고 주소를 따른다. */
  const [dragged, setDragged] = useState<{
    centerMs: number;
    fromAt: number | undefined;
  } | null>(null);
  if (dragged && dragged.fromAt !== search.at) setDragged(null);

  const { width, measure } = useElementWidth();
  const { width: mapWidth, measure: measureMap } = useElementWidth();
  const board = layDay(day);
  const opened = useOpenedView(day, search);
  const { workKey } = opened;
  const itemOf = (call: string | null) =>
    board.actions.find(({ action }) => action.call === call);

  const { heldCall, holdAction } = useCurrentAction({
    selectedCall: search.action,
    workKey,
  });
  const held = itemOf(heldCall);
  const scrollerRef = useOpenedScroll({
    workKey,
    topY: nearestAction(board, opened)?.topY ?? null,
    held: held && { call: held.action.call, topY: held.topY },
  });

  const lengthMs = useKeptLength({
    span: search.span,
    width,
    onLengthChange: () => frame && onViewChange(addressOf(frame.view)),
  });

  const frame =
    width === null
      ? null
      : frameBoard({
          board,
          viewX: width,
          centerMs:
            dragged && dragged.fromAt === search.at
              ? dragged.centerMs
              : opened.centerMs,
          lengthMs,
        });
  const current =
    held ??
    (frame && nearestAction(board, { workKey, centerMs: frame.view.centerMs }));
  const currentCall = current?.action.call;
  const scene =
    frame &&
    placeScene({
      day,
      board,
      frame,
      workKey,
      choice: { selectedCall: search.action, currentCall },
    });

  const map = mapWidth === null ? null : frameMap(board, mapWidth);

  const addressOf = (view: TimelineView, work = workKey) => ({
    work: work ?? ALL_WORKS,
    at: Math.round(view.centerMs),
    span: frame ? Math.round(frame.viewport.lengthMs(view)) : undefined,
  });
  const showView = (view: TimelineView) => {
    setDragged(null);
    onViewChange(addressOf(view));
  };
  const redraw = (centerMs: number) =>
    setDragged({ centerMs, fromAt: search.at });
  const settle = (centerMs: number, action = search.action) => {
    if (!frame) return;

    redraw(centerMs);
    onViewChange({ ...addressOf({ ...frame.view, centerMs }), action });
  };
  const selectAction = (call: string) =>
    frame && onViewChange({ ...addressOf(frame.view), action: call });
  /** 화면 밖의 행동이면 그 때로 옮긴다. */
  const showAction = ({ action, span }: BoardAction, isOpen: boolean) => {
    if (!frame) return;

    if (!isInFrame(frame, span.startMs)) {
      settle(span.startMs, isOpen ? action.call : undefined);
    } else if (isOpen) {
      selectAction(action.call);
    }
  };
  const moveCurrent = (key: string) => {
    if (currentCall === undefined) return;

    const next = itemOf(
      moveBy(key, { actions: day.actions, current: currentCall }),
    );
    if (!next) return;

    holdAction(next.action.call);
    showAction(next, search.action !== undefined);
  };

  return (
    <MovingBoard
      blocks={<HookBlocks actions={day.actions} workKey={workKey} />}
      controls={
        frame &&
        scene && (
          <>
            <WorkPicker
              works={listWorks(day.works, board.actions)}
              workKey={workKey}
              onPick={(work) => onViewChange(addressOf(frame.view, work))}
              onFit={(span) => showView(frame.viewport.fitRange(span))}
            />
            <ZoomControl
              frame={frame}
              hasFoldInView={scene.hasFoldInView}
              onViewChange={showView}
            />
          </>
        )
      }
      notes={
        <>
          <BoardLegend />
          {notice}
        </>
      }
      stack={board.stack}
      counts={countLanes(day, workKey)}
      frame={frame}
      map={map}
      floorLabel={
        scene
          ? `행동의 타임라인 ${formatClock(scene.startMs)}부터 ${formatClock(scene.endMs)}까지`
          : "행동의 타임라인"
      }
      currentCall={currentCall}
      followed={{
        workKey,
        starts: board.actions
          .filter(({ action }) => workKey === null || action.work === workKey)
          .map(({ span }) => span.startMs),
        hasSelected: search.action !== undefined,
      }}
      scrollerRef={scrollerRef}
      measureRef={measure}
      measureMapRef={measureMap}
      mapPicture={
        map && (
          <MapPicture
            scene={placeMap({ board, map, workKey })}
            hasStageRecord={day.hasStageRecord}
          />
        )
      }
      ruler={scene && <TimeRuler ticks={scene.ticks} folds={scene.folds} />}
      backdrop={
        <LaneFloors stack={board.stack} hasStageRecord={day.hasStageRecord} />
      }
      onRedraw={redraw}
      onSettle={(centerMs) => settle(centerMs)}
      onMoveKey={moveCurrent}
      onOpenKey={() => current && showAction(current, true)}
    >
      {scene && (
        <SceneLayer
          scene={scene}
          hasStageRecord={day.hasStageRecord}
          onSelect={selectAction}
        />
      )}
    </MovingBoard>
  );
};

const LaneFloors = ({
  stack,
  hasStageRecord,
}: {
  stack: LaneStack;
  hasStageRecord: boolean;
}) =>
  STAGE_LANES.map((lane, index) => (
    <div
      key={lane}
      className="absolute inset-x-0 flex items-center border-t border-line px-3"
      style={{
        top: stack.lanes[index]?.topY,
        height: stack.lanes[index]?.heightY,
      }}
    >
      {!hasStageRecord && lane !== "unknown" && (
        <div className="h-2 flex-1 bg-base-none" />
      )}
    </div>
  ));

const SceneLayer = ({
  scene,
  hasStageRecord,
  onSelect,
}: {
  scene: BoardScene;
  hasStageRecord: boolean;
  onSelect: (call: string) => void;
}) => (
  <>
    {scene.ticks.map(({ atMs, x }) => (
      <div
        key={atMs}
        className="absolute inset-y-0 border-l border-line"
        style={{ left: x }}
      />
    ))}
    {scene.folds.map((fold) => (
      <Fold key={fold.startMs} fold={fold} />
    ))}
    {scene.flags.map((flag) => (
      <Flag key={flag.id} flag={flag} />
    ))}
    {scene.runningEnds.map((end) => (
      <RunningLine key={end.workKey} end={end} />
    ))}
    <ActionLines links={scene.links} />
    {scene.blocks.map((block) => (
      <ActionBlock
        key={block.call}
        block={block}
        tone={hasStageRecord ? STAGE_TONES[block.lane] : UNRECORDED_TONE}
        onSelect={onSelect}
      />
    ))}
    <MarkLines marks={scene.marks} links={scene.markLinks} />
    {scene.marks.map((mark) => (
      <BlockMark key={mark.id} mark={mark} onSelect={onSelect} />
    ))}
  </>
);

const Fold = ({ fold: { length, x, widthX } }: { fold: BoardFold }) => (
  <div
    role="img"
    aria-label={`접은 틈 ${length}`}
    className="absolute inset-y-0 fold-hatch"
    style={{ left: x, width: widthX }}
  />
);

const Flag = ({ flag: { x, isDim, hasText } }: { flag: BoardFlag }) => (
  <div
    className={cn(
      "absolute top-3.5 flex items-start gap-1.5 text-label font-medium whitespace-nowrap",
      isDim ? "text-ink-faint" : "text-ink",
    )}
    style={{ left: x }}
  >
    <svg aria-hidden width={15} height={22} className="fill-current">
      <path d="M0 0H15L11 4.5L15 9H1.5V22H0Z" />
    </svg>
    {hasText && !isDim && "지시"}
  </div>
);

const RunningLine = ({ end: { x, hasText } }: { end: RunningEnd }) => (
  <div
    className="pointer-events-none absolute inset-y-0 border-l border-dashed border-ink-faint pt-3.5 pl-2 text-label font-semibold whitespace-nowrap text-ink"
    style={{ left: x }}
  >
    {hasText && "도는 중"}
  </div>
);
