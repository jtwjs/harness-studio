import { type ReactNode, useState } from "react";

import { formatClock } from "@/entities/day";
import type { DayResponse } from "@/shared/api";
import { useElementWidth } from "@/shared/model/element-width";
import { useIsWideWindow } from "@/shared/model/wide-window";
import { Tooltip } from "@/shared/ui/tooltip";

import { STAGE_LANES } from "../../config/stage-lanes";
import { STAGE_TONES, UNRECORDED_TONE } from "../../config/stage-tones";
import { ALL_WORKS } from "../../config/timeline";
import type { LaneStack } from "../../lib/lane-stack";
import type { TimelineView } from "../../lib/view-window";
import {
  type BoardFrame,
  bringIntoFrame,
  frameBoard,
  frameMap,
  isInFrame,
} from "../../model/board-frame";
import {
  type BoardFlag,
  type BoardFold,
  type BoardScene,
  type RunningEnd,
  placeScene,
} from "../../model/board-scene";
import {
  type BoardAction,
  layDay,
  listStarts,
  nearestAction,
} from "../../model/day-board";
import { moveBy } from "../../model/board-keys";
import { listWorks } from "../../model/day-works";
import { placeMap } from "../../model/map-scene";
import { countLanes } from "../../model/stage-lanes";
import { isWorkRunning, type OpenedView } from "../../model/opened-view";
import type { TimelineSearch } from "../../model/timeline-search";
import { useCurrentAction } from "../../model/use-current-action";
import { useKeptLength } from "../../model/use-kept-length";
import { useOpenedScroll } from "../../model/use-opened-scroll";
import type { NextDay, WorkDays } from "../../model/work-days";
import { ActionBlock } from "../action-block";
import { ActionLines } from "../action-lines";
import { BlockMark } from "../block-mark";
import { BlockTooltips } from "../block-tooltips";
import { BoardLegend } from "../board-legend";
import { CheckMark } from "../check-mark";
import { DaySeam } from "../day-seam";
import { DeviceCounts } from "../device-counts";
import { MadeMark } from "../made-mark";
import { MarkLines } from "../mark-lines";
import { MapPicture } from "../mini-map";
import { MovingBoard } from "../moving-board";
import { TimeRuler } from "../time-ruler";
import { WorkPicker } from "../work-picker";
import { ZoomControl } from "../zoom-control";

interface StageBoardProps {
  day: DayResponse;
  search: TimelineSearch;
  opened: OpenedView;
  /** 고른 작업이 하루뿐이거나 아직 모르면 `null`이다. */
  workDays: WorkDays | null;
  /** 작업 고르기의 옆에 둔다. */
  reasonsButton: ReactNode;
  /** 바닥의 바로 위에 둔다. */
  reasons: ReactNode;
  /** 바닥의 아래 줄에서 읽는 법의 뒤에 둔다. */
  notice: ReactNode;
  onViewChange: (view: Omit<TimelineSearch, "day">) => void;
  onNextDayOpen: (next: NextDay) => void;
}

export const StageBoard = ({
  day,
  search,
  opened,
  workDays,
  reasonsButton,
  reasons,
  notice,
  onViewChange,
  onNextDayOpen,
}: StageBoardProps) => {
  const { at, span } = search;
  const [dragged, setDragged] = useState<{
    view: TimelineView;
    from: Pick<TimelineSearch, "at" | "span">;
  } | null>(null);
  const isAddressChanged =
    dragged !== null && (dragged.from.at !== at || dragged.from.span !== span);
  if (isAddressChanged) setDragged(null);

  const draggedView = isAddressChanged ? null : (dragged?.view ?? null);
  const dragTo = (view: TimelineView) =>
    setDragged({ view, from: { at, span } });

  const { width, measure } = useElementWidth();
  const { width: mapWidth, measure: measureMap } = useElementWidth();
  const isWide = useIsWideWindow();
  const { workKey } = opened;
  const counts = countLanes(day, workKey);
  const board = layDay(day, counts, isWide);
  const works = listWorks(day.works, board.actions);
  const nextDays = workDays?.nextDays ?? [];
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

  const openedFrame =
    width === null
      ? null
      : frameBoard({
          board,
          viewX: width,
          opened,
          draggedView,
          lengthMs,
          nextDays,
          isRunning: isWorkRunning(day.works, workKey),
        });
  const isFirstRange = opened.range !== null && draggedView === null;
  const isResized = lengthMs !== search.span && draggedView === null;
  const selected = itemOf(search.action ?? null);
  const frame =
    openedFrame && isResized && selected
      ? bringIntoFrame(openedFrame, selected.span.startMs)
      : openedFrame;
  const current =
    held ??
    (frame &&
      nearestAction(board, {
        workKey,
        centerMs: isFirstRange ? opened.centerMs : frame.view.centerMs,
      }));
  const currentCall = current?.action.call;
  const scene =
    frame &&
    placeScene({
      day,
      board,
      frame,
      workKey,
      choice: { selectedCall: search.action, currentCall },
      nextDays,
    });

  const map = mapWidth === null ? null : frameMap(board, mapWidth);

  const addressOf = (view: TimelineView, work = workKey) => ({
    work: work ?? ALL_WORKS,
    at: Math.round(view.centerMs),
    span: frame ? Math.round(frame.viewport.lengthMs(view)) : undefined,
  });
  const moveAddress = (
    view: TimelineView,
    next: Omit<TimelineSearch, "day">,
  ) => {
    // 때와 길이가 지금 주소와 같으면 주소가 바뀌지 않아, 끌던 범위를 버릴 때가 오지 않는다.
    if (next.at === at && next.span === span) setDragged(null);
    else dragTo(view);
    onViewChange(next);
  };
  const settle = (view: TimelineView, action = search.action) =>
    moveAddress(view, { ...addressOf(view), action });
  const selectAction = (call: string) =>
    frame && onViewChange({ ...addressOf(frame.view), action: call });
  const showAction = (
    { action, span }: BoardAction,
    shown: BoardFrame,
    isOpen: boolean,
  ) => {
    if (!isInFrame(shown, span.startMs)) {
      settle(
        { ...shown.view, centerMs: span.startMs },
        isOpen ? action.call : undefined,
      );
    } else if (isOpen) {
      onViewChange({ ...addressOf(shown.view), action: action.call });
    }
  };
  const moveCurrent = (key: string, shown: BoardFrame) => {
    if (currentCall === undefined) return;

    const next = itemOf(
      moveBy(key, { actions: day.actions, current: currentCall }),
    );
    if (!next) return;

    holdAction(next.action.call);
    showAction(next, shown, search.action !== undefined);
  };

  const renderControls = (
    shown: BoardFrame,
    changeView: (change: () => void) => void,
  ) => {
    const showView = (view: TimelineView) => changeView(() => settle(view));
    const pickWork = (work: string | null) =>
      changeView(() => moveAddress(shown.view, addressOf(shown.view, work)));

    return (
      scene && (
        <>
          <div className="flex min-w-0 items-center gap-1">
            <WorkPicker
              works={works}
              workKey={workKey}
              longSpan={workDays?.span}
              onPick={pickWork}
              onFit={(span) => showView(shown.viewport.fitRange(span))}
            />
            {reasonsButton}
          </div>
          <ZoomControl
            frame={shown}
            hasFoldInView={scene.hasFoldInView}
            onViewChange={showView}
          />
        </>
      )
    );
  };

  return (
    <MovingBoard
      deviceCounts={<DeviceCounts day={day} workKey={workKey} />}
      controls={renderControls}
      panel={reasons}
      notes={
        <>
          <BoardLegend />
          {notice}
        </>
      }
      stack={board.stack}
      counts={counts}
      frame={frame}
      map={map}
      floorLabel={
        scene
          ? `행동의 타임라인 ${formatClock(scene.startMs)}부터 ${formatClock(scene.endMs)}까지`
          : "행동의 타임라인"
      }
      currentCall={currentCall}
      currentWork={current?.action.work ?? null}
      followed={{
        workKey,
        starts: listStarts(board, workKey),
        isHeld: isFirstRange || search.action !== undefined,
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
      ruler={
        frame &&
        scene && (
          <TimeRuler
            viewX={frame.viewX}
            ticks={scene.ticks}
            folds={scene.folds}
            seams={scene.seams}
          />
        )
      }
      backdrop={
        <LaneFloors stack={board.stack} hasStageRecord={day.hasStageRecord} />
      }
      onRedraw={dragTo}
      onSettle={(view) => settle(view)}
      onMoveKey={moveCurrent}
      onOpenKey={(shown) => current && showAction(current, shown, true)}
    >
      {scene && (
        <SceneLayer
          scene={scene}
          hasStageRecord={day.hasStageRecord}
          onSelect={selectAction}
          onNextDayOpen={onNextDayOpen}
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
  onNextDayOpen,
}: {
  scene: BoardScene;
  hasStageRecord: boolean;
  onSelect: (call: string) => void;
  onNextDayOpen: (next: NextDay) => void;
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
    {scene.runningEnds.map((end) => (
      <RunningLine key={end.workKey} end={end} />
    ))}
    <ActionLines links={scene.links} />
    <BlockTooltips blocks={scene.blocks}>
      {scene.blocks.map((block) => (
        <ActionBlock
          key={block.call}
          block={block}
          tone={hasStageRecord ? STAGE_TONES[block.lane] : UNRECORDED_TONE}
          onSelect={onSelect}
        />
      ))}
    </BlockTooltips>
    {scene.checks
      .filter(({ shape }) => shape !== "blocked")
      .map((check) => (
        <CheckMark key={check.id} check={check} onSelect={onSelect} />
      ))}
    <MarkLines marks={scene.marks} links={scene.markLinks} />
    {scene.marks.map((mark) => (
      <BlockMark key={mark.id} mark={mark} onSelect={onSelect} />
    ))}
    {scene.checks
      .filter(({ shape }) => shape === "blocked")
      .map((check) => (
        <CheckMark key={check.id} check={check} onSelect={onSelect} />
      ))}
    {scene.seams.map((seam) => (
      <DaySeam key={seam.next.side} seam={seam} onOpen={onNextDayOpen} />
    ))}
    {scene.made.map((made) => (
      <MadeMark key={made.id} made={made} onSelect={onSelect} />
    ))}
    {scene.flags.map((flag) => (
      <Flag key={flag.id} flag={flag} />
    ))}
  </>
);

const Fold = ({
  fold: { length, x, widthX, hasText },
}: {
  fold: BoardFold;
}) => {
  const words = `접은 틈 ${length}`;
  const gap = (
    <div
      role="img"
      aria-label={words}
      className="absolute inset-y-0 fold-hatch"
      style={{ left: x, width: widthX }}
    />
  );

  return hasText ? (
    gap
  ) : (
    <Tooltip side="top" content={words}>
      {gap}
    </Tooltip>
  );
};

const Flag = ({ flag: { work, x, isDim, hasText } }: { flag: BoardFlag }) => (
  <div
    data-work={work}
    data-dim={isDim || undefined}
    data-keep-shape
    className="pointer-events-none absolute top-3.5 flex origin-left items-start gap-1.5 text-label font-medium whitespace-nowrap text-ink dim:text-ink-faint"
    style={{ left: x }}
  >
    <svg aria-hidden width={15} height={22} className="fill-current">
      <path d="M0 0H15L11 4.5L15 9H1.5V22H0Z" />
    </svg>
    {hasText && !isDim && <span className="dim:invisible">지시</span>}
  </div>
);

const RunningLine = ({ end: { x, hasText } }: { end: RunningEnd }) => (
  <div
    data-keep-shape
    className="pointer-events-none absolute inset-y-0 origin-left border-l border-dashed border-ink-faint pt-3.5 pl-2 text-label font-semibold whitespace-nowrap text-ink"
    style={{ left: x }}
  >
    {hasText && "도는 중"}
  </div>
);
