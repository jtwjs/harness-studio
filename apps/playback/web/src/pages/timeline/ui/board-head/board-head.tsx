import type { DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import type { TimelineView } from "../../lib/view-window";
import type { BoardFrame } from "../../model/board-frame";
import { countDay } from "../../model/count-day";
import type { DayBoard } from "../../model/day-board";
import { listWorks } from "../../model/day-works";
import { WorkPicker } from "../work-picker";
import { ZoomControl } from "../zoom-control";

interface BoardHeadProps {
  day: DayResponse;
  board: DayBoard;
  frame: BoardFrame;
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
  hasFoldInView: boolean;
  onWorkPick: (workKey: string | null) => void;
  onViewChange: (view: TimelineView) => void;
}

export const BoardHead = ({
  day,
  board,
  frame,
  workKey,
  hasFoldInView,
  onWorkPick,
  onViewChange,
}: BoardHeadProps) => (
  <>
    <HookBlocks
      inWork={workKey === null ? null : countDay(day.actions, workKey).blocks}
      inDay={countDay(day.actions, null).blocks}
    />
    <div className="ml-auto flex min-w-0 items-center gap-4">
      <WorkPicker
        works={listWorks(day.works, board.actions)}
        workKey={workKey}
        onPick={onWorkPick}
        onFit={(span) => onViewChange(frame.viewport.fitRange(span))}
      />
      <ZoomControl
        frame={frame}
        hasFoldInView={hasFoldInView}
        onViewChange={onViewChange}
      />
    </div>
  </>
);

const HookBlocks = ({
  inWork,
  inDay,
}: {
  /** 모든 작업을 골랐으면 `null`이다. */
  inWork: number | null;
  inDay: number;
}) => (
  <div
    role="group"
    aria-label="훅 막음"
    className="flex shrink-0 items-center gap-1"
  >
    <svg aria-hidden width={16} height={16}>
      <circle cx={8} cy={8} r={6} className="fill-device-hook stroke-ink" />
    </svg>
    <span className="hidden text-label text-ink-body wide:inline">훅 막음</span>
    <span className="font-mono text-value">
      <span
        className={cn(
          (inWork ?? inDay) === 0 ? "text-ink-mute" : "font-semibold text-ink",
        )}
      >
        {inWork ?? inDay}
      </span>
      {inWork !== null && (
        <span className="text-value-small text-ink-mute">{`/${inDay}`}</span>
      )}
    </span>
  </div>
);
