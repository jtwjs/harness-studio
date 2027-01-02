import { describe, expect, it } from "bun:test";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import { buildActivity } from "./activity.ts";
import { firstBlockMsOf } from "./rows.ts";

type Input = Parameters<typeof buildActivity>[0];

const LAST_DAY = "2026-12-30";
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const call = (id: string, atMs: number) => ({ call: id, atMs });
const deny = (id: string, atMs: number, over: Partial<Deny> = {}): Deny => ({
  t: new Date(atMs).toISOString(),
  atMs,
  repo: "sample-repo",
  session: "sess-1",
  rule: "sample-guard/pattern-a",
  tool: "Edit",
  call: id,
  branch: "feature/a",
  dir: "sample-repo",
  hook: "sample-guard",
  origin: null,
  harness: "0.0.0",
  ...over,
});

const hookLine = (
  id: string,
  atMs: number,
  outcome: HookLine["outcome"],
): HookLine => ({
  at: new Date(atMs).toISOString(),
  atMs,
  repo: "sample-repo",
  hook: "sample-guard",
  outcome,
  word: outcome,
  session: "sess-1",
  test: false,
  call: id,
  branch: "feature/a",
  stage: null,
  stageBy: null,
  mainRepo: "sample-repo",
  track: null,
});

const build = (over: Partial<Input> = {}) =>
  buildActivity({
    project: "sample-repo",
    lastDay: LAST_DAY,
    calls: [],
    firstCallMs: at(1),
    denies: [],
    hookLines: [],
    firstBlockMs: firstBlockMsOf(over.denies ?? [], over.hookLines ?? []),
    isCounting: false,
    ...over,
  });
const countsOn = (day: string, over: Partial<Input>) => {
  const found = build(over).days.find((counted) => counted.day === day);
  if (found === undefined) throw new Error(`${day}이 없다`);

  return { actions: found.actions, blocks: found.blocks };
};

describe("날마다의 행동 수와 막은 수", () => {
  it("고른 날로 끝나는 30일을 이른 날부터 낸다", () => {
    const days = build().days.map(({ day }) => day);

    expect(days).toHaveLength(30);
    expect(days.slice(0, 2)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(days.at(-1)).toBe(LAST_DAY);
  });

  context("자정의 앞과 뒤에 행동한 경우", () => {
    it("이 컴퓨터의 시간대로 날을 가른다", () => {
      const calls = [
        call("before", at(10, 0) - 1),
        call("midnight", at(10, 0)),
        call("late", at(10, 23)),
      ];

      expect(countsOn("2026-12-09", { calls }).actions).toEqual({ value: 1 });
      expect(countsOn("2026-12-10", { calls }).actions).toEqual({ value: 2 });
    });
  });

  context("한 행동을 훅 둘이 막고, 다른 프로젝트의 막음도 적힌 경우", () => {
    it("이 프로젝트의 막음만 훅마다 하나씩 센다", () => {
      const counts = countsOn("2026-12-10", {
        calls: [call("a", at(10)), call("b", at(10))],
        denies: [
          deny("a", at(10)),
          deny("a", at(10), { hook: "other-guard", rule: "other-guard/x" }),
          deny("a", at(10)),
          deny("elsewhere", at(10)),
        ],
      });

      expect(counts).toEqual({ actions: { value: 2 }, blocks: { value: 2 } });
    });
  });

  context("행동의 기록이 거절 기록보다 먼저 시작된 경우", () => {
    const over = {
      calls: [call("a", at(12))],
      firstCallMs: at(5),
      denies: [deny("a", at(12))],
    };

    it("저마다 첫 줄이 있는 날부터 세고, 그 앞은 0이 아니라 기록 없음이다", () => {
      expect(countsOn("2026-12-04", over)).toEqual({
        actions: { none: "no-record" },
        blocks: { none: "no-record" },
      });
      expect(countsOn("2026-12-05", over)).toEqual({
        actions: { value: 0 },
        blocks: { none: "no-record" },
      });
      expect(countsOn("2026-12-12", over)).toEqual({
        actions: { value: 1 },
        blocks: { value: 1 },
      });
      expect(countsOn("2026-12-13", over)).toEqual({
        actions: { value: 0 },
        blocks: { value: 0 },
      });
    });
  });

  context("거절 기록 없이 훅 기록에만 막음이 있는 경우", () => {
    const over = {
      calls: [call("a", at(12))],
      hookLines: [
        hookLine("p", at(8), "passed"),
        hookLine("a", at(12), "blocked"),
      ],
    };

    it("훅 기록의 첫 막음이 있는 날부터 센다", () => {
      expect(countsOn("2026-12-11", over)).toMatchObject({
        blocks: { none: "no-record" },
      });
      expect(countsOn("2026-12-12", over)).toMatchObject({
        blocks: { value: 1 },
      });
      expect(countsOn("2026-12-13", over)).toMatchObject({
        blocks: { value: 0 },
      });
    });
  });

  context("막음의 기록이 이 프로젝트의 첫 막음보다 먼저 시작된 경우", () => {
    it("그 사이의 날은 기록 없음이 아니라 0이다", () => {
      const over = {
        calls: [call("a", at(12))],
        denies: [deny("a", at(12))],
        firstBlockMs: at(8),
      };

      expect(countsOn("2026-12-07", over)).toMatchObject({
        blocks: { none: "no-record" },
      });
      expect(countsOn("2026-12-08", over)).toMatchObject({
        blocks: { value: 0 },
      });
      expect(countsOn("2026-12-12", over)).toMatchObject({
        blocks: { value: 1 },
      });
    });
  });

  context("어느 기록에도 줄이 하나도 없는 경우", () => {
    it("모든 날이 기록 없음이다", () => {
      const { days, firstDay } = build({ firstCallMs: null });

      expect(firstDay).toBeNull();
      expect(
        days.every(
          ({ actions, blocks }) =>
            "none" in actions &&
            actions.none === "no-record" &&
            "none" in blocks &&
            blocks.none === "no-record",
        ),
      ).toBe(true);
    });
  });

  context("이 프로젝트의 첫 행동이 30일보다 앞인 경우", () => {
    it("그날을 셀 수 있는 가장 이른 날로 낸다", () => {
      const early = new Date(2026, 9, 3, 9).getTime();

      expect(
        build({
          calls: [call("later", at(10)), call("early", early)],
          firstCallMs: early,
        }).firstDay,
      ).toBe("2026-10-03");
    });
  });

  context("색인을 만드는 동안인 경우", () => {
    it("지금까지 센 수나 기록 없음 대신 집계 중이라고 한다", () => {
      const { days, firstDay } = build({
        calls: [call("a", at(10))],
        firstCallMs: at(10),
        isCounting: true,
      });

      expect(firstDay).toBeNull();
      expect(days).toHaveLength(30);
      expect(
        new Set(days.map(({ actions }) => JSON.stringify(actions))),
      ).toEqual(new Set([JSON.stringify({ none: "counting" })]));
      expect(new Set(days.map(({ blocks }) => JSON.stringify(blocks)))).toEqual(
        new Set([JSON.stringify({ none: "counting" })]),
      );
    });
  });
});
