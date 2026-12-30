import type { DayAction, DayResponse } from "@/shared/api";

import { assignRows } from "../lib/lane-rows.ts";
import { blockTopY, type LaneStack, stackLanes } from "../lib/lane-stack.ts";
import { type ActionSpan, spanActions } from "./action-spans.ts";
import type { OpenedView } from "./opened-view.ts";
import { laneOf, STAGE_LANES, type StageLane } from "./stage-lanes.ts";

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

/** 보는 때와 확대에 따라 바뀌지 않는 하루의 자리다. */
export const layDay = ({
  actions,
  hasStageRecord,
  measured,
}: DayResponse): DayBoard => {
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
    laneRows.map(({ rowCount }, index) =>
      hasStageRecord && STAGE_LANES[index] !== "unknown"
        ? Math.max(STAGE_MIN_ROWS, rowCount)
        : rowCount,
    ),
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

/** 고른 작업에서 `centerMs`에 가장 가까운 행동의 줄이다. 그런 행동이 없으면 `null`이다. */
export const nearestTopY = (
  { actions }: DayBoard,
  { workKey, centerMs }: OpenedView,
): number | null => {
  const [nearest] = actions
    .filter(({ action }) => workKey === null || action.work === workKey)
    .map(({ span, topY }) => ({
      topY,
      awayMs: Math.abs(span.startMs - centerMs),
    }))
    .toSorted((one, other) => one.awayMs - other.awayMs);

  return nearest?.topY ?? null;
};
