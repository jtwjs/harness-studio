import { describe, expect, it } from "vitest";
import type { Check, DayAction, DayResponse } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";
import { STAGE_LANES } from "../config/stage-lanes.ts";
import { layDay } from "./day-board.ts";
import { countLanes, type StageLane } from "./stage-lanes.ts";

const AT = "2026-12-01T00:00:00.000Z";
/** 행동의 줄 수만으로 정한 높이다. */
const ONE_ROW_Y = 43;
const TWO_ROWS_Y = 71;

interface Filled {
  lane?: StageLane;
  /** 나란히 도는 행동의 수이고, 저마다 한 줄이다. */
  rows?: number;
  has?: ("block" | "violation" | "gate" | "gate-block")[];
  hasStageRecord?: boolean;
}

const dayOf = ({
  lane = "unknown",
  rows = 1,
  has = [],
  hasStageRecord = true,
}: Filled): DayResponse => {
  const check = (outcome: Check["outcome"]): Check => ({
    source: "gate",
    name: "tests-pass",
    outcome,
    reason: null,
    at: AT,
    call: "a-0",
  });

  return {
    project: "sample-shop",
    day: "2026-12-01",
    hasStageRecord,
    works: [],
    actions: Array.from({ length: rows }, (_, index): DayAction => ({
      call: `a-${String(index)}`,
      work: "a",
      agent: `agent-${String(index)}`,
      delegated: null,
      message: `a-${String(index)}`,
      startedAt: AT,
      endedAt: "2026-12-01T00:01:00.000Z",
      failed: false,
      waitedForUser: false,
      tool: "Bash",
      targetName: null,
      stage: lane,
      stageSource: "record",
      blocks:
        index === 0 && has.includes("block")
          ? [{ hook: "sample-guard", again: false }]
          : [],
      nextCall: null,
      made: [],
    })),
    instructions: [],
    unreadAgentFiles: 0,
    violations:
      has.includes("violation") && lane === "implement"
        ? [{ work: "a", stage: lane, at: AT, rule: "sample-rule" }]
        : [],
    checks: [
      ...(has.includes("gate") ? [check("passed")] : []),
      ...(has.includes("gate-block") ? [check("blocked")] : []),
    ],
    measured: { from: AT, to: AT, readAt: "2026-12-01T01:00:00.000Z" },
  };
};
const laneHeights = (filled: Filled, isWide: boolean) => {
  const day = dayOf(filled);
  const { lanes } = layDay(day, countLanes(day, null), isWide).stack;

  return STAGE_LANES.map((_, index) => lanes[index]?.heightY);
};
const heightOf = (filled: Filled, isWide: boolean) =>
  laneHeights(filled, isWide)[STAGE_LANES.indexOf(filled.lane ?? "unknown")];

const EVERY = ["block", "violation", "gate", "gate-block"] as const;

describe("단계 칸의 높이", () => {
  context("훅 막힘 · 위반 · 게이트가 다 있는 경우", () => {
    it.each<[string, Filled, boolean, number]>([
      ["넓은 화면에서 글이 줄보다 높으면", {}, true, 62],
      [
        "넓은 화면에서 줄이 글보다 높으면",
        { lane: "implement" },
        true,
        TWO_ROWS_Y,
      ],
      ["좁은 화면에서는 수마다 한 줄이라", { lane: "implement" }, false, 110],
      ["좁은 화면에서도 줄이 더 높으면", { rows: 5 }, false, 155],
    ])("%s 글이 다 들어가는 높이다", (_, filled, isWide, heightY) => {
      expect(heightOf({ ...filled, has: [...EVERY] }, isWide)).toBe(heightY);
    });
  });

  context("좁은 화면에서 게이트가 통과만 한 경우", () => {
    it("막힘의 줄을 비워 두지 않는다", () => {
      expect(heightOf({ has: ["gate"] }, false)).toBe(62);
    });
  });

  context("게이트가 없고 글이 두 줄보다 많지 않은 경우", () => {
    it.each<[string, Filled, boolean, number]>([
      ["넓은 화면의 단계 모름", { has: ["block"] }, true, ONE_ROW_Y],
      ["좁은 화면의 단계 모름", {}, false, ONE_ROW_Y],
      ["넓은 화면의 구현", { lane: "implement" }, true, TWO_ROWS_Y],
      ["좁은 화면의 구현", { lane: "implement" }, false, TWO_ROWS_Y],
    ])("%s은 줄 수만으로 정한다", (_, filled, isWide, heightY) => {
      expect(heightOf(filled, isWide)).toBe(heightY);
    });
  });

  context("단계 기록이 없는 날인 경우", () => {
    it("빈 여섯 단계는 얇다", () => {
      expect(laneHeights({ hasStageRecord: false }, false).slice(0, 6)).toEqual(
        Array.from({ length: 6 }, () => ONE_ROW_Y),
      );
    });
  });

  context("한 칸이 글 때문에 높아진 경우", () => {
    it("아래 칸과 바닥을 그만큼 내리고, 행동의 첫 줄은 칸의 위에서 같은 거리에 둔다", () => {
      const day = dayOf({ lane: "implement", has: [...EVERY] });
      const { stack, actions } = layDay(day, countLanes(day, null), false);
      const index = STAGE_LANES.indexOf("implement");
      const lane = stack.lanes[index];
      const last = stack.lanes.at(-1);
      if (!lane || !last) throw new Error("칸이 없다");

      expect(stack.lanes[index + 1]?.topY).toBe(lane.topY + 110);
      expect(stack.heightY).toBe(last.topY + last.heightY);
      expect(actions[0]?.topY).toBe(lane.topY + 14);
    });
  });
});
