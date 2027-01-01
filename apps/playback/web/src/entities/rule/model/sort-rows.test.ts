import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import { HOOK_ROW, type Row, RULE_ROW } from "@/shared/test/rule-samples.ts";
import { sortRows } from "./sort-rows.ts";

const NONE = { none: "no-record" } as const;
const ROWS: Row[] = [
  { ...HOOK_ROW, id: "unrecorded", blocked: NONE, blockedRate: NONE },
  {
    ...HOOK_ROW,
    id: "few",
    drifted: { part: 3, whole: 4 },
    blocked: { value: 9 },
    blockedRate: { part: 9, whole: 10 },
  },
  {
    ...HOOK_ROW,
    id: "many",
    drifted: { part: 3, whole: 90 },
    blocked: { value: 100 },
    blockedRate: { part: 100, whole: 1_000 },
  },
];

const idsBy = (
  ...order: [Parameters<typeof sortRows>[1]["column"], "asc" | "desc"]
) =>
  sortRows(ROWS, { column: order[0], direction: order[1] }).map(({ id }) => id);

describe("막음이 적은 훅 · 많은 훅 · 막음의 기록이 없는 훅", () => {
  context("막음의 차례로 놓은 경우", () => {
    it("많은 차례든 적은 차례든 기록이 없는 줄은 뒤에 있다", () => {
      expect(idsBy("blocked", "desc")).toEqual(["many", "few", "unrecorded"]);
      expect(idsBy("blocked", "asc")).toEqual(["few", "many", "unrecorded"]);
    });
  });

  context("막은 비율이 큰 차례로 놓은 경우", () => {
    it("막음의 수가 아니라 비율이 큰 것이 위다", () => {
      expect(idsBy("blockedRate", "desc")).toEqual([
        "few",
        "many",
        "unrecorded",
      ]);
    });
  });

  context("어긋난 작업의 차례로 놓은 경우", () => {
    it("비율이 아니라 작업의 수로 견주고, 수가 같으면 받은 차례다", () => {
      expect(idsBy("drifted", "desc")).toEqual(["few", "many", "unrecorded"]);
      expect(idsBy("drifted", "asc")).toEqual(["unrecorded", "few", "many"]);
    });
  });
});

describe("판정이 여러 꼴인 규칙", () => {
  const ruleOf = (
    id: string,
    judgments: Row["judgments"],
    violationRate: Row["violationRate"],
  ): Row => ({ ...RULE_ROW, id, judgments, violationRate });
  const RULES: Row[] = [
    ruleOf("not-judged", NONE, NONE),
    ruleOf(
      "never-hit",
      { violated: 0, kept: 0, notApplicable: 9, unknown: 1 },
      { part: 0, whole: 0 },
    ),
    ruleOf(
      "often",
      { violated: 8, kept: 32, notApplicable: 1, unknown: 0 },
      { part: 8, whole: 40 },
    ),
    ruleOf(
      "mostly",
      { violated: 3, kept: 1, notApplicable: 4, unknown: 0 },
      { part: 3, whole: 4 },
    ),
  ];

  it.each([
    ["violated", ["often", "mostly", "never-hit", "not-judged"]],
    ["kept", ["often", "mostly", "never-hit", "not-judged"]],
    ["notApplicable", ["never-hit", "mostly", "often", "not-judged"]],
    ["violationRate", ["mostly", "often", "not-judged", "never-hit"]],
  ] as const)("「%s」의 많은 차례에서 값이 없는 것은 뒤다", (column, ids) => {
    expect(
      sortRows(RULES, { column, direction: "desc" }).map(({ id }) => id),
    ).toEqual(ids);
  });
});
