import { describe, expect, it } from "vitest";
import type { DayAction } from "@/shared/api";
import { chainOf } from "./block-chain.ts";
import { context } from "@/shared/test/bdd.ts";

const minute = (value: number) =>
  `2026-12-01T00:${String(value).padStart(2, "0")}:00.000Z`;
const action = (
  call: string,
  atMinute: number,
  rest: Partial<DayAction> = {},
): DayAction => ({
  call,
  work: "list",
  agent: "main",
  delegated: null,
  message: call,
  startedAt: minute(atMinute),
  endedAt: minute(atMinute),
  failed: false,
  waitedForUser: false,
  tool: "Bash",
  targetName: null,
  stage: "implement",
  stageSource: "record",
  blocks: [],
  nextCall: null,
  made: [],
  ...rest,
});
const blocked = (
  call: string,
  atMinute: number,
  nextCall: string | null,
  [hook, again]: [hook: string, again: boolean],
) =>
  action(call, atMinute, {
    failed: true,
    blocks: [{ hook, again }],
    nextCall,
  });

const chain = (
  actions: DayAction[],
  call: string,
  instructions: { work: string; at: string }[] = [],
) =>
  chainOf({ actions, instructions }, call).steps.map((step) =>
    step.kind === "instruction"
      ? [step.kind, step.at]
      : [step.kind, step.action.call],
  );

describe("막힌 행동의 이어짐", () => {
  context("같은 훅에 또 막히고 다른 훅에 막힌 뒤 통과한 경우", () => {
    const actions = [
      blocked("first", 1, "second", ["one", false]),
      blocked("second", 2, "third", ["one", true]),
      blocked("third", 4, "passed", ["two", false]),
      action("passed", 5),
      action("later", 6),
    ];
    const whole = [
      ["blocked", "first"],
      ["blocked-again", "second"],
      ["blocked-other", "third"],
      ["passed", "passed"],
    ];

    it("어느 막힘에서 열어도 처음부터 통과까지 같은 차례다", () => {
      expect(chain(actions, "first")).toEqual(whole);
      expect(chain(actions, "third")).toEqual(whole);
    });

    it("사이에 든 그 작업의 지시만 때의 자리에 넣는다", () => {
      const instructions = [
        { work: "list", at: minute(0) },
        { work: "list", at: minute(3) },
        { work: "cart", at: minute(3) },
        { work: "list", at: minute(6) },
      ];

      expect(chain(actions, "second", instructions)).toEqual([
        ["blocked", "first"],
        ["blocked-again", "second"],
        ["instruction", minute(3)],
        ["blocked-other", "third"],
        ["passed", "passed"],
      ]);
    });
  });

  context("한 번에 부른 행동 둘이 같이 막힌 경우", () => {
    it("둘 다 처음 막힘으로 넣는다", () => {
      const actions = [
        blocked("left", 1, "passed", ["one", false]),
        blocked("right", 1, "passed", ["one", false]),
        action("passed", 2),
      ];

      expect(chain(actions, "right")).toEqual([
        ["blocked", "left"],
        ["blocked", "right"],
        ["passed", "passed"],
      ]);
    });
  });

  context("막힌 뒤의 행동이 통과로 끝나지 않은 경우", () => {
    it("실패와 결과가 아직인 것을 통과와 가른다", () => {
      const first = blocked("first", 1, "next", ["one", false]);

      expect(
        chain([first, action("next", 2, { failed: true })], "first").at(-1),
      ).toEqual(["failed", "next"]);
      expect(
        chain([first, action("next", 2, { endedAt: null })], "first").at(-1),
      ).toEqual(["running", "next"]);
    });
  });

  context("다음 행동이 그날에 없는 경우", () => {
    it("막힘에서 끝난다", () => {
      const actions = [blocked("first", 1, "tomorrow", ["one", false])];

      expect(chain(actions, "first")).toEqual([["blocked", "first"]]);
    });
  });

  context("이어짐이 끝난 뒤에 같은 훅이 또 막은 경우", () => {
    it("그 작업에서 그 훅이 막은 것만 센다", () => {
      const actions = [
        blocked("first", 1, "passed", ["one", false]),
        action("passed", 2),
        blocked("same", 3, null, ["one", true]),
        blocked("other-hook", 4, null, ["two", false]),
        {
          ...blocked("other-work", 5, null, ["one", false]),
          work: "cart",
        },
      ];

      expect(chainOf({ actions, instructions: [] }, "first").later).toEqual([
        { hook: "one", blocks: 1 },
      ]);
    });
  });
});
