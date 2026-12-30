import type { DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/model/element-width";

import { STAGE_TONES, UNRECORDED_TONE } from "../../config/stage-tones";
import {
  type BoardFlag,
  type BoardFold,
  placeScene,
} from "../../model/board-scene";
import { layDay } from "../../model/day-board";
import { openedView } from "../../model/opened-view";
import { countLanes, STAGE_LANES } from "../../model/stage-lanes";
import { ALL_WORKS, type TimelineSearch } from "../../model/timeline-search";
import { ActionBlock } from "../action-block";
import { ActionLines } from "../action-lines";
import { BlockMark } from "../block-mark";
import { MarkLines } from "../mark-lines";
import { StageLanes } from "../stage-lanes";
import { TimeRuler } from "../time-ruler";

interface StageBoardProps {
  day: DayResponse;
  search: TimelineSearch;
  onViewChange: (view: Omit<TimelineSearch, "day">) => void;
}

export const StageBoard = ({ day, search, onViewChange }: StageBoardProps) => {
  const { width, measure } = useElementWidth();

  const board = layDay(day);
  const { stack } = board;
  const opened = openedView(day, search);
  const scene =
    width === null
      ? null
      : placeScene({
          day,
          board,
          opened,
          viewX: width,
          selectedCall: search.action,
        });

  const selectAction = (call: string) =>
    scene &&
    onViewChange({
      work: opened.workKey ?? ALL_WORKS,
      action: call,
      at: scene.centerMs,
      span: scene.lengthMs,
    });

  return (
    <StageLanes
      stack={stack}
      counts={countLanes(day, opened.workKey)}
      ruler={scene && <TimeRuler ticks={scene.ticks} folds={scene.folds} />}
    >
      <div ref={measure} className="absolute inset-0 overflow-clip">
        {scene?.ticks.map(({ atMs, x }) => (
          <div
            key={atMs}
            className="absolute inset-y-0 border-l border-line"
            style={{ left: x }}
          />
        ))}
        {scene?.folds.map((fold) => (
          <Fold key={fold.startMs} fold={fold} />
        ))}
        {STAGE_LANES.map((lane, index) => (
          <div
            key={lane}
            className="absolute inset-x-0 flex items-center border-t border-line px-3"
            style={{
              top: stack.lanes[index]?.topY,
              height: stack.lanes[index]?.heightY,
            }}
          >
            {!day.hasStageRecord && lane !== "unknown" && (
              <div className="h-2 flex-1 bg-base-none" />
            )}
          </div>
        ))}
        {scene && (
          <>
            {scene.flags.map((flag) => (
              <Flag key={flag.id} flag={flag} />
            ))}
            <ActionLines links={scene.links} />
            {scene.blocks.map((block) => (
              <ActionBlock
                key={block.call}
                block={block}
                tone={
                  day.hasStageRecord ? STAGE_TONES[block.lane] : UNRECORDED_TONE
                }
                onSelect={selectAction}
              />
            ))}
            <MarkLines marks={scene.marks} links={scene.markLinks} />
            {scene.marks.map((mark) => (
              <BlockMark key={mark.id} mark={mark} onSelect={selectAction} />
            ))}
          </>
        )}
      </div>
    </StageLanes>
  );
};

const Fold = ({ fold: { length, x, widthX } }: { fold: BoardFold }) => (
  <div
    role="img"
    aria-label={`접은 틈 ${length}`}
    className="absolute inset-y-0 bg-surface fold-hatch"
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
