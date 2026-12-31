import { describe, expect, it } from "vitest";
import type { DayResponse } from "@/shared/api";
import { firstView } from "./first-view.ts";
import { context } from "@/shared/test/bdd.ts";

type Action = DayResponse["actions"][number];

const at = (hour: number) =>
  `2026-12-01T${String(hour).padStart(2, "0")}:00:00.000Z`;
const work = (key: string, drifted: boolean): DayResponse["works"][number] => ({
  key,
  name: key,
  nameFrom: "branch",
  kind: "work",
  continuesBefore: false,
  continuesAfter: false,
  drifted,
  unreadAgentFiles: 0,
  running: false,
});
const action = (
  call: string,
  workKey: string,
  hour: number,
  blocks: Action["blocks"] = [],
): Action => ({
  call,
  work: workKey,
  agent: workKey,
  delegated: null,
  message: call,
  startedAt: at(hour),
  endedAt: at(hour),
  failed: false,
  waitedForUser: false,
  tool: "Bash",
  targetName: null,
  stage: "implement",
  stageSource: "record",
  blocks,
  nextCall: null,
  made: [],
});
const blocked = { hook: "sample-guard", again: false };
const again = { hook: "sample-guard", again: true };

describe("타임라인을 처음 여는 자리", () => {
  context(
    "오전에 어긋난 작업이 둘 있고 오후에 어긋나지 않은 작업이 있는 경우",
    () => {
      it("나중에 어긋난 작업의 마지막 또 막힌 행동을 연다", () => {
        expect(
          firstView({
            works: [
              work("late", true),
              work("early", true),
              work("fine", false),
            ],
            actions: [
              action("e-1", "early", 1, [again]),
              action("l-1", "late", 2, [blocked]),
              action("l-2", "late", 3, [again]),
              action("l-3", "late", 4, [blocked]),
              action("e-2", "early", 5),
              action("f-1", "fine", 6, [blocked]),
            ],
          }),
        ).toEqual({ work: "late", call: "l-2", centerMs: Date.parse(at(3)) });
      });
    },
  );

  context("어긋난 작업이 없는 경우", () => {
    it("마지막 행동과 그 작업을 연다", () => {
      expect(
        firstView({
          works: [work("a", false), work("b", false)],
          actions: [action("a-1", "a", 1, [blocked]), action("b-1", "b", 2)],
        }),
      ).toEqual({ work: "b", call: "b-1", centerMs: Date.parse(at(2)) });
    });
  });

  context("행동이 없는 날인 경우", () => {
    it("빈 값을 낸다", () => {
      expect(firstView({ works: [], actions: [] })).toBeNull();
    });
  });
});
