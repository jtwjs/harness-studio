import { describe, expect, it } from "bun:test";
import type { Judgment } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import { findViolations, placeJudgments } from "./day-violations.ts";

const DAY_MS = Date.UTC(2026, 11, 1);
/** 그날의 0시부터 센 분이다. */
const at = (minute: number) => DAY_MS + minute * 60_000;
const iso = (minute: number) => new Date(at(minute)).toISOString();

const judged = (
  minute: number,
  over: Partial<Omit<Judgment, "atMs" | "t">> = {},
): Judgment => ({
  t: iso(minute),
  atMs: at(minute),
  repo: "sample-repo",
  session: "sess-1",
  stage: "구현",
  rule: "sample-rule",
  result: "어김",
  call: `judge-${minute}`,
  nth: 1,
  branch: "feature/a",
  where: null,
  ...over,
});
const call = (id: string, minute: number, session = "sess-1") => ({
  call: id,
  session,
  atMs: at(minute),
});

const placed = (judgments: Judgment[]) => ({
  judgments,
  calls: [
    call("early", 1),
    call("other-session", 3, "sess-2"),
    call("late", 10),
    call("past", 20),
  ],
  workOf: new Map([
    ["early", "b:feature/a"],
    ["other-session", "b:feature/c"],
    ["late", "b:feature/b"],
    ["past", "b:feature/past"],
  ]),
  workOfBranch: (branch: string | null) =>
    branch === null || branch === "main" ? null : `b:${branch}`,
  dayKeys: new Set(["b:feature/a", "b:feature/b", "b:feature/c"]),
});

const violationsOf = (judgments: Judgment[]) =>
  findViolations(placed(judgments));
const worksOf = (judgments: Judgment[]) =>
  violationsOf(judgments).map(({ work }) => work);

describe("그날의 규칙 위반", () => {
  context("계획과 구현의 어김에 다른 결과의 판정이 섞인 경우", () => {
    it("어김만 때의 차례로 낸다", () => {
      const found = violationsOf([
        judged(9, { stage: "계획", rule: "later-rule" }),
        judged(6, { result: "지킴" }),
        judged(6, { result: "해당없음" }),
        judged(6, { result: "모름" }),
        judged(5),
      ]);

      expect(
        found.map(({ at: time, ...rest }) => ({
          ...rest,
          atMs: Date.parse(time),
        })),
      ).toEqual([
        {
          work: "b:feature/a",
          stage: "implement",
          rule: "sample-rule",
          atMs: at(5),
        },
        {
          work: "b:feature/a",
          stage: "plan",
          rule: "later-rule",
          atMs: at(9),
        },
      ]);
    });
  });

  context("브랜치로 작업을 알 수 없는 경우", () => {
    it("그 세션이 판정까지 마지막으로 한 행동의 작업에 붙인다", () => {
      expect(
        worksOf([
          judged(5, { branch: null }),
          judged(10, { branch: "main" }),
          judged(11, { branch: null, session: "sess-2" }),
        ]),
      ).toEqual(["b:feature/a", "b:feature/b", "b:feature/c"]);
    });

    it("세션을 모르거나 그 앞에 한 행동이 없으면 비운다", () => {
      expect(
        worksOf([
          judged(0, { branch: null }),
          judged(5, { branch: null, session: null }),
        ]),
      ).toEqual([null, null]);
    });
  });

  context("찾은 작업이 그날에 없는 경우", () => {
    it("다른 작업에 붙이지 않고 비운다", () => {
      expect(
        worksOf([
          judged(5, { branch: "feature/a2" }),
          judged(21, { branch: null }),
        ]),
      ).toEqual([null, null]);
    });
  });
});

describe("판정마다의 작업", () => {
  context("위반이 아닌 판정이 섞인 경우", () => {
    it("위반과 같은 법으로 모든 판정에 작업을 붙인다", () => {
      const judgments = [
        judged(5, { result: "지킴" }),
        judged(10, { result: "해당없음", branch: null }),
        judged(11, { result: "모름", branch: null, session: null }),
        judged(12, { branch: "feature/a2" }),
      ];

      expect(placeJudgments(placed(judgments))).toEqual([
        { judgment: judgments[0], work: "b:feature/a" },
        { judgment: judgments[1], work: "b:feature/b" },
        { judgment: judgments[2], work: null },
        { judgment: judgments[3], work: null },
      ]);
    });
  });
});
