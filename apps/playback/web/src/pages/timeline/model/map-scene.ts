import { STAGE_LANES } from "../config/stage-lanes.ts";
import { type MapBar, type MapSpan, layMapRow } from "../lib/map-layout.ts";
import { MINUTE_MS } from "../lib/time-scale.ts";
import { placeTicks, type TimeTick } from "../lib/time-ticks.ts";
import type { BoardFrame } from "./board-frame.ts";
import type { BoardAction, DayBoard } from "./day-board.ts";
import type { StageLane } from "./stage-lanes.ts";

const TICK_X = 48;

export type MapScene = {
  ticks: TimeTick[];
  folds: { x: number; widthX: number }[];
  lanes: { lane: StageLane; bars: MapBar[] }[];
  blocks: MapBar[];
};

interface MapSceneOptions {
  board: DayBoard;
  map: BoardFrame;
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
}

export const placeMap = ({
  board,
  map: { viewport, view, viewX },
  workKey,
}: MapSceneOptions): MapScene => {
  const scale = viewport.scaleOf(view);
  const toSpan = ({ action, span }: BoardAction): MapSpan => ({
    startX: scale.toX(span.startMs),
    endX: scale.toX(span.endMs),
    isDim: workKey !== null && action.work !== workKey,
  });
  const folds = scale.folds.map(({ startX, endMs }) => ({
    x: startX,
    widthX: scale.toX(endMs) - startX,
  }));

  return {
    ticks: placeTicks({
      scale,
      minuteX: view.minuteX,
      fromX: 0,
      toX: viewX - TICK_X,
      gapX: TICK_X,
      minStepMs: MINUTE_MS,
      foldGapX: (folds[0]?.widthX ?? 0) / 2,
    }),
    folds,
    lanes: STAGE_LANES.map((stage) => ({
      lane: stage,
      bars: layMapRow(
        board.actions.filter(({ lane }) => lane === stage).map(toSpan),
        viewX,
      ),
    })),
    blocks: layMapRow(
      board.actions
        .filter(({ action }) => action.blocks.length > 0)
        .map(toSpan)
        .map((span) => ({ ...span, endX: span.startX })),
      viewX,
    ),
  };
};
