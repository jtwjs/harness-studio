import type { DayAction, DayResponse } from "@/shared/api";

import { STAGE_LANES } from "../config/stage-lanes.ts";
import { assignRows } from "../lib/lane-rows.ts";
import { blockTopY, type LaneStack, stackLanes } from "../lib/lane-stack.ts";
import { type ActionSpan, spanActions } from "./action-spans.ts";
import { laneTextY } from "./lane-lines.ts";
import type { OpenedView } from "./opened-view.ts";
import { type LaneCounts, laneOf, type StageLane } from "./stage-lanes.ts";

const STAGE_MIN_ROWS = 2;

export type BoardAction = {
  action: DayAction;
  span: ActionSpan;
  lane: StageLane;
  topY: number;
};

export type DayBoard = {
  actions: BoardAction[];
  stack: LaneStack;
};

const minRowsOf = (lane: StageLane, { stages }: LaneCounts) => {
  const count = stages[lane];

  return lane !== "unknown" && count && count.actions + count.violations > 0
    ? STAGE_MIN_ROWS
    : 1;
};

/** 보는 때와 확대에 따라 바뀌지 않는 하루의 자리다. 줄 머리에 셀 것이 없는 단계는 얇다. */
export const layDay = (
  { actions, hasStageRecord, measured }: DayResponse,
  counts: LaneCounts,
  isWide: boolean,
): DayBoard => {
  const spans = spanActions(actions, Date.parse(measured.readAt));
  const placed = actions.flatMap((action, index) => {
    const span = spans[index];

    return span ? [{ action, span, lane: laneOf(action, hasStageRecord) }] : [];
  });
  const laneRows = STAGE_LANES.map((stage) =>
    assignRows(
      placed
        .filter(({ lane }) => lane === stage)
        .map(({ action, span }) => ({
          id: action.call,
          owner: action.agent,
          startMs: span.startMs,
          endMs: span.endMs,
        })),
    ),
  );
  const stack = stackLanes(
    STAGE_LANES.map((lane, index) => ({
      rowCount: Math.max(
        minRowsOf(lane, counts),
        laneRows[index]?.rowCount ?? 0,
      ),
      textY: laneTextY(counts.stages[lane], isWide),
    })),
  );

  return {
    stack,
    actions: placed.flatMap((item) => {
      const index = STAGE_LANES.indexOf(item.lane);
      const lane = stack.lanes[index];
      const row = laneRows[index]?.rows.get(item.action.call);

      return lane && row !== undefined
        ? [{ ...item, topY: blockTopY(lane, row) }]
        : [];
    }),
  };
};

const inWork = ({ actions }: DayBoard, workKey: string | null) =>
  actions.filter(({ action }) => workKey === null || action.work === workKey);

/** `workKey`가 `null`이면 모든 작업의 것이다. */
export const listStarts = (board: DayBoard, workKey: string | null): number[] =>
  inWork(board, workKey).map(({ span }) => span.startMs);

/** 고른 작업에서 `centerMs`에 가장 가까운 행동이다. 그런 행동이 없으면 `null`이다. */
export const nearestAction = (
  board: DayBoard,
  { workKey, centerMs }: Pick<OpenedView, "workKey" | "centerMs">,
): BoardAction | null => {
  const awayMs = ({ span }: BoardAction) => Math.abs(span.startMs - centerMs);
  const [nearest] = inWork(board, workKey).toSorted(
    (one, other) => awayMs(one) - awayMs(other),
  );

  return nearest ?? null;
};
