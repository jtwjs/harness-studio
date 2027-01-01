import { describe, expect, it } from "vitest";
import type { Check, DayAction, DayResponse } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";
import { countLanes } from "./stage-lanes.ts";

const AT = "2026-12-01T00:00:00.000Z";

const action = (
  call: string,
  work: string,
  stage: DayAction["stage"],
): DayAction => ({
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
  blocks: [],
  nextCall: null,
  made: [],
});
const check = (
  call: string | null,
  outcome: Check["outcome"] = "passed",
): Check => ({
  source: "gate",
  name: "tests-pass",
  outcome,
  reason: null,
  at: AT,
  call,
});
const dayWith = (over: Partial<DayResponse>): DayResponse => ({
  project: "sample-shop",
  day: "2026-12-01",
  hasStageRecord: true,
  works: [],
  actions: [
    action("a-1", "a", "implement"),
    action("a-2", "a", "outside"),
    action("b-1", "b", "implement"),
  ],
  instructions: [],
  unreadAgentFiles: 0,
  violations: [],
  checks: [],
  measured: { from: AT, to: AT, readAt: AT },
  ...over,
});
const checksOf = (day: DayResponse, workKey: string | null) => {
  const { stages } = countLanes(day, workKey);

  return {
    implement: stages.implement?.checks,
    review: stages.review?.checks,
    unknown: stages.unknown?.checks,
  };
};

describe("단계마다 센 게이트", () => {
  const checks = [
    ...Array.from({ length: 9 }, () => check("a-1")),
    check("a-1", "blocked"),
    check("a-2", "error"),
    check("b-1", "blocked"),
    check(null, "blocked"),
  ];

  it("부른 행동의 단계에 돈 수와 막힌 수를 세고, 부른 행동을 못 찾은 것은 세지 않는다", () => {
    expect(checksOf(dayWith({ checks }), null)).toEqual({
      implement: { ran: 11, blocked: 2 },
      review: { ran: 0, blocked: 0 },
      unknown: { ran: 1, blocked: 0 },
    });
  });

  context("작업을 고른 경우", () => {
    it("그 작업의 행동이 부른 것만 센다", () => {
      expect(checksOf(dayWith({ checks }), "a").implement).toEqual({
        ran: 10,
        blocked: 1,
      });
    });
  });

  context("단계 기록이 없는 날인 경우", () => {
    it("단계 모름에 모두 센다", () => {
      expect(
        checksOf(dayWith({ checks, hasStageRecord: false }), null),
      ).toEqual({
        implement: undefined,
        review: undefined,
        unknown: { ran: 12, blocked: 2 },
      });
    });
  });
});
