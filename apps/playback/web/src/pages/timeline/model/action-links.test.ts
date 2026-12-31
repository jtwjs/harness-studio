import { describe, expect, it } from "vitest";
import type { DayAction } from "@/shared/api";
import { linkActions, linkInstructions } from "./action-links.ts";
import { context } from "@/shared/test/bdd.ts";

const at = (minute: number) =>
  new Date(
    Date.parse("2026-12-01T00:00:00.000Z") + minute * 60_000,
  ).toISOString();

const action = (
  call: string,
  minute: number,
  over: Partial<DayAction> = {},
): DayAction => ({
  call,
  work: "work-1",
  agent: "sess-1",
  delegated: null,
  message: `msg-${call}`,
  startedAt: at(minute),
  endedAt: at(minute),
  failed: false,
  waitedForUser: false,
  tool: "Bash",
  targetName: null,
  stage: "plan",
  stageSource: "record",
  blocks: [],
  nextCall: null,
  made: [],
  ...over,
});
const helper = (agent: string, by: string | null) => ({
  agent,
  delegated: { by },
});

const linksOf = (
  actions: DayAction[],
  instructions: { work: string; at: string }[] = [],
) => linkActions({ actions, instructions }).map(({ from, to }) => [from, to]);

describe("하루의 행동을 잇는 선", () => {
  context("한 지시 안에서 단계가 바뀐 경우", () => {
    it("일어난 차례로 잇고 단계가 바뀌는 곳에서 끊지 않는다", () => {
      expect(
        linksOf([
          action("a", 1),
          action("b", 2),
          action("c", 3, { stage: "implement" }),
        ]),
      ).toEqual([
        ["a", "b"],
        ["b", "c"],
      ]);
    });
  });

  context("두 행동 사이에 지시가 든 경우", () => {
    it("그 작업의 지시를 넘어서는 잇지 않는다", () => {
      const actions = [action("a", 1), action("b", 3)];

      expect(linksOf(actions, [{ work: "work-1", at: at(2) }])).toEqual([]);
      expect(linksOf(actions, [{ work: "work-2", at: at(2) }])).toEqual([
        ["a", "b"],
      ]);
    });
  });

  context("한 메시지에서 셋을 같이 부른 경우", () => {
    const together = { message: "msg-together" };

    it("앞의 행동에서 셋으로 갈라지고, 셋끼리는 잇지 않고, 마지막 것만 다음으로 간다", () => {
      expect(
        linksOf([
          action("before", 1),
          action("one", 2, together),
          action("two", 2, together),
          action("three", 2, together),
          action("after", 3),
        ]),
      ).toEqual([
        ["before", "one"],
        ["before", "two"],
        ["before", "three"],
        ["three", "after"],
      ]);
    });

    it("맡긴 에이전트가 처음에 같이 불렀으면 맡긴 행동에서 갈라진다", () => {
      const own = { ...helper("agent-1", "ask"), ...together };

      expect(
        linksOf([
          action("ask", 1),
          action("one", 2, own),
          action("two", 2, own),
        ]),
      ).toEqual([
        ["ask", "one"],
        ["ask", "two"],
      ]);
    });
  });

  context("에이전트 둘을 나란히 맡긴 경우", () => {
    it("맡긴 행동마다 그 에이전트의 첫 행동에 잇고, 맡긴 에이전트의 선은 지시로 끊지 않는다", () => {
      const links = linksOf(
        [
          action("ask-1", 1, { message: "msg-ask" }),
          action("ask-2", 1, { message: "msg-ask" }),
          action("two-1", 2, helper("agent-2", "ask-2")),
          action("one-1", 3, helper("agent-1", "ask-1")),
          action("two-2", 5, helper("agent-2", "ask-2")),
        ],
        [{ work: "work-1", at: at(4) }],
      );

      expect(links.sort()).toEqual([
        ["ask-1", "one-1"],
        ["ask-2", "two-1"],
        ["two-1", "two-2"],
      ]);
    });
  });

  context("맡긴 행동이 이 날에 없거나 번호를 모르는 경우", () => {
    it("맡긴 선을 내지 않는다", () => {
      expect(
        linksOf([
          action("a", 1),
          action("one-1", 2, helper("agent-1", "yesterday")),
          action("two-1", 3, helper("agent-2", null)),
        ]),
      ).toEqual([]);
    });
  });
});

describe("지시에서 행동으로 잇는 선", () => {
  const ask = (minute: number, work = "work-1") => ({ work, at: at(minute) });

  it("그 뒤 같은 작업의 첫 행동에 잇고, 다음 메시지의 행동에는 잇지 않는다", () => {
    expect(
      linkInstructions({
        actions: [
          action("before", 1),
          action("other", 3, { work: "work-2" }),
          action("first", 4),
          action("second", 5),
        ],
        instructions: [ask(2)],
      }),
    ).toEqual([{ at: at(2), to: "first" }]);
  });

  it("첫 행동과 한 메시지에서 같이 부른 행동 모두에 잇는다", () => {
    const together = { message: "msg-together" };

    expect(
      linkInstructions({
        actions: [
          action("one", 3, together),
          action("two", 3, together),
          action("later", 4),
        ],
        instructions: [ask(2)],
      }),
    ).toEqual([
      { at: at(2), to: "one" },
      { at: at(2), to: "two" },
    ]);
  });

  it("맡긴 에이전트의 행동에는 잇지 않는다", () => {
    expect(
      linkInstructions({
        actions: [
          action("ask-1", 1),
          action("one-1", 3, helper("agent-1", "ask-1")),
          action("mine", 4),
        ],
        instructions: [ask(2)],
      }),
    ).toEqual([{ at: at(2), to: "mine" }]);
  });

  context("다음 지시까지 그 작업의 행동이 없는 경우", () => {
    it("잇지 않는다", () => {
      expect(
        linkInstructions({
          actions: [action("late", 4)],
          instructions: [ask(1), ask(2, "work-2"), ask(3), ask(5)],
        }),
      ).toEqual([{ at: at(3), to: "late" }]);
    });
  });
});
