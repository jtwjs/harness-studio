import { describe, expect, it } from "vitest";
import type { Check } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";
import { countChecks, countUnlinked } from "./count-checks.ts";

const check = (call: string | null, outcome: Check["outcome"]): Check => ({
  source: "gate",
  name: "tests-pass",
  outcome,
  reason: null,
  at: "2026-12-01T00:00:00.000Z",
  call,
});

const ACTIONS = [
  { call: "a-1", work: "a" },
  { call: "b-1", work: "b" },
];
const CHECKS = [
  check("a-1", "passed"),
  check("a-1", "blocked"),
  check("a-1", "skipped"),
  check("b-1", "error"),
  check(null, "blocked"),
  check(null, "passed"),
];

describe("게이트의 수", () => {
  context("작업을 고르지 않은 경우", () => {
    it("부른 행동을 못 찾은 것까지 모두 세고, 막힘만 막힌 수에 넣는다", () => {
      expect(countChecks({ checks: CHECKS, actions: ACTIONS }, null)).toEqual({
        ran: 6,
        blocked: 2,
      });
    });
  });

  context("작업 하나를 고른 경우", () => {
    it("그 작업의 행동이 부른 것만 센다", () => {
      expect(countChecks({ checks: CHECKS, actions: ACTIONS }, "a")).toEqual({
        ran: 3,
        blocked: 1,
      });
      expect(countChecks({ checks: CHECKS, actions: ACTIONS }, "b")).toEqual({
        ran: 1,
        blocked: 0,
      });
    });
  });

  it("부른 행동을 못 찾은 것을 따로 센다", () => {
    expect(countUnlinked(CHECKS)).toEqual({ ran: 2, blocked: 1 });
  });
});
