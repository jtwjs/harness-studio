import { describe, expect, it } from "vitest";
import type { DayResponse } from "@/shared/api";
import { countDay } from "./count-day.ts";
import { context } from "@/shared/test/bdd.ts";

type Action = DayResponse["actions"][number];

const AT = "2026-12-01T00:00:00.000Z";
const action = (
  call: string,
  work: string,
  stage: Action["stage"],
  hooks: string[] = [],
): Action => ({
  call,
  work,
  agent: work,
  delegated: null,
  message: call,
  startedAt: AT,
  endedAt: AT,
  failed: false,
  waitedForUser: false,
  tool: "Bash",
  targetName: null,
  stage,
  stageSource: "record",
  blocks: hooks.map((hook) => ({ hook, again: false })),
  nextCall: null,
  made: [],
});

const ACTIONS = [
  action("a-1", "a", "plan"),
  action("a-2", "a", "implement", ["one", "two"]),
  action("b-1", "b", "implement", ["one"]),
  action("b-2", "b", "unknown"),
];
const NOTHING = { actions: 0, blocks: 0 };
const EMPTY = {
  design: NOTHING,
  plan: NOTHING,
  implement: NOTHING,
  review: NOTHING,
  retro: NOTHING,
  "wrap-up": NOTHING,
  outside: NOTHING,
  unknown: NOTHING,
};

describe("하루의 수", () => {
  context("작업을 고르지 않은 경우", () => {
    it("모든 작업의 행동과 막음을 단계마다 센다. 한 행동을 훅 둘이 막으면 막음은 둘이다", () => {
      expect(countDay(ACTIONS, null)).toEqual({
        blocks: 3,
        stages: {
          ...EMPTY,
          plan: { actions: 1, blocks: 0 },
          implement: { actions: 2, blocks: 3 },
          unknown: { actions: 1, blocks: 0 },
        },
      });
    });
  });

  context("작업을 고른 경우", () => {
    it("그 작업의 것만 센다", () => {
      expect(countDay(ACTIONS, "b")).toEqual({
        blocks: 1,
        stages: {
          ...EMPTY,
          implement: { actions: 1, blocks: 1 },
          unknown: { actions: 1, blocks: 0 },
        },
      });
    });
  });
});
