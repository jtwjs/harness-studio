import { describe, expect, it } from "vitest";
import type { DayAction } from "@/shared/api";
import { spanActions } from "./action-spans.ts";
import { context } from "@/shared/test/bdd.ts";

const DAY_MS = Date.parse("2026-12-01T00:00:00.000Z");
const at = (minutes: number) => DAY_MS + minutes * 60_000;
const NOW_MS = at(600);

const action = (
  call: string,
  [start, end]: [start: number, end: number | null],
  over: Partial<DayAction> = {},
): DayAction => ({
  call,
  work: "work-1",
  agent: "sess-1",
  delegated: null,
  message: `msg-${call}`,
  startedAt: new Date(at(start)).toISOString(),
  endedAt: end === null ? null : new Date(at(end)).toISOString(),
  failed: false,
  waitedForUser: false,
  tool: "Bash",
  targetName: null,
  stage: "implement",
  stageSource: "record",
  blocks: [],
  nextCall: null,
  made: [],
  ...over,
});

const spansOf = (actions: DayAction[], nowMs = NOW_MS) =>
  spanActions(actions, nowMs).map(({ call, startMs, runEndMs, endMs }) => [
    call,
    (startMs - DAY_MS) / 60_000,
    runEndMs && (runEndMs - DAY_MS) / 60_000,
    (endMs - DAY_MS) / 60_000,
  ]);

describe("하루의 행동", () => {
  context("다음 행동이 2분 뒤인 행동과 8분 뒤인 행동인 경우", () => {
    it("첫째의 폭은 2분이고 둘째는 5분이다", () => {
      expect(
        spansOf([
          action("a", [0, 1]),
          action("b", [2, 3]),
          action("c", [10, 11]),
        ]),
      ).toEqual([
        ["a", 0, 1, 2],
        ["b", 2, 3, 7],
        ["c", 10, 11, 11],
      ]);
    });
  });

  context("다른 에이전트의 행동이 사이에 든 경우", () => {
    it("같은 에이전트의 다음 행동까지로 잰다", () => {
      expect(
        spansOf([
          action("a", [0, 1]),
          action("other", [2, 3], { agent: "sess-2" }),
          action("b", [4, 5]),
        ])[0],
      ).toEqual(["a", 0, 1, 4]);
    });
  });

  context("5분보다 오래 돈 행동인 경우", () => {
    it("돈 시간을 자르지 않는다", () => {
      expect(spansOf([action("a", [0, 20]), action("b", [28, 29])])[0]).toEqual(
        ["a", 0, 20, 20],
      );
    });
  });

  context("한 메시지에서 둘을 같이 부른 경우", () => {
    it("앞의 것의 폭은 돈 시간의 끝까지다", () => {
      expect(
        spansOf([
          action("a", [0, 2]),
          action("b", [0, 1]),
          action("c", [3, 4]),
        ]),
      ).toEqual([
        ["a", 0, 2, 2],
        ["b", 0, 1, 3],
        ["c", 3, 4, 4],
      ]);
    });
  });

  context("사용자를 기다린 행동인 경우", () => {
    it("돈 시간을 비우고 기다린 시간을 5분에서 자른다", () => {
      const waited = { waitedForUser: true };

      expect(
        spansOf([
          action("long", [0, 60], waited),
          action("short", [61, 63], waited),
          action("last", [64, 90], waited),
        ]),
      ).toEqual([
        ["long", 0, null, 5],
        ["short", 61, null, 64],
        ["last", 64, null, 69],
      ]);
    });
  });

  context("결과가 아직 오지 않은 행동인 경우", () => {
    it("지금까지로 재고 5분에서 자른다", () => {
      const running = [action("a", [0, null])];

      expect(spansOf(running, at(3))).toEqual([["a", 0, null, 3]]);
      expect(spansOf(running, at(9))).toEqual([["a", 0, null, 5]]);
    });
  });
});
