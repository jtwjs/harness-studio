import { describe, expect, it } from "bun:test";
import type { Judgment } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import {
  buildVerdicts,
  isUnreadIn,
  type ProjectJudgments,
} from "./dashboard-verdicts.ts";
import { periodRangeOf } from "./range-records.ts";

const JUDGED_AT = "2026-12-18T10:00:00+09:00";

const judged = (
  rule: string,
  result: Judgment["result"],
  over: Partial<Judgment> = {},
): Judgment => ({
  t: JUDGED_AT,
  atMs: Date.parse(JUDGED_AT),
  repo: "sample-shop",
  session: "sess-0001",
  stage: "구현",
  rule,
  result,
  call: null,
  nth: null,
  branch: "feature/sample",
  where: null,
  ...over,
});
const times = (count: number, make: () => Judgment) =>
  Array.from({ length: count }, make);

const projectOf = (
  judgments: Judgment[],
  over: Partial<ProjectJudgments> = {},
): ProjectJudgments => ({
  key: "sample-shop",
  judgments,
  rules: ["rule-a", "rule-b"],
  hasHarness: true,
  ...over,
});
const shownOf = (project: ProjectJudgments) =>
  buildVerdicts([project], false).projects.get(project.key);

describe("프로젝트의 판정", () => {
  it("지킴과 위반을 세고 가장 많이 위반한 규칙을 낸다", () => {
    expect(
      shownOf(
        projectOf([
          ...times(3, () => judged("rule-a", "어김")),
          judged("rule-b", "어김"),
          ...times(5, () => judged("rule-b", "지킴")),
          judged("rule-b", "해당없음"),
          judged("rule-b", "모름"),
        ]),
      ),
    ).toEqual({
      kept: 5,
      violated: 4,
      mostViolated: { rule: "rule-a", violated: 3 },
    });
  });

  context("같은 판정이 여러 줄인 경우", () => {
    it("한 번만 센다", () => {
      const same = { call: "agent-sample-02", nth: 1 };

      expect(
        shownOf(
          projectOf([
            judged("rule-a", "어김", { ...same, where: "a.ts:1" }),
            judged("rule-a", "어김", { ...same, where: "b.ts:2" }),
          ]),
        ),
      ).toMatchObject({ kept: 0, violated: 1 });
    });
  });

  context("위반이 없는 경우", () => {
    it("가장 많이 위반한 규칙이 없다고 낸다", () => {
      expect(shownOf(projectOf([judged("rule-a", "지킴")]))).toEqual({
        kept: 1,
        violated: 0,
        mostViolated: null,
      });
    });
  });

  context("가장 많이 위반한 규칙이 둘인 경우", () => {
    it("나중에 위반한 것이고, 때도 같으면 이름이 앞인 것이다", () => {
      const later = { atMs: Date.parse("2026-12-19T10:00:00+09:00") };

      expect(
        shownOf(
          projectOf([
            judged("rule-b", "어김", later),
            judged("rule-a", "어김"),
          ]),
        ),
      ).toMatchObject({ mostViolated: { rule: "rule-b", violated: 1 } });
      expect(
        shownOf(
          projectOf([judged("rule-b", "어김"), judged("rule-a", "어김")]),
        ),
      ).toMatchObject({ mostViolated: { rule: "rule-a", violated: 1 } });
    });
  });

  context("지킴과 위반이 하나도 없는 경우", () => {
    it("0이 아니라 기록 없음이고, 하네스도 없으면 하네스 없음이다", () => {
      const onlyUnknown = [
        judged("rule-a", "해당없음"),
        judged("rule-a", "모름"),
      ];

      expect(shownOf(projectOf([]))).toEqual({ none: "no-record" });
      expect(shownOf(projectOf(onlyUnknown))).toEqual({ none: "no-record" });
      expect(shownOf(projectOf([], { hasHarness: false }))).toEqual({
        none: "no-harness",
      });
    });
  });

  context("하네스는 없지만 판정이 있는 경우", () => {
    it("그 수를 낸다", () => {
      expect(
        shownOf(projectOf([judged("rule-a", "지킴")], { hasHarness: false })),
      ).toMatchObject({ kept: 1, violated: 0 });
    });
  });
});

describe("모든 프로젝트를 더한 판정", () => {
  const shop = projectOf([
    ...times(9, () => judged("rule-a", "지킴")),
    judged("rule-b", "어김"),
  ]);
  const notes = projectOf(
    [judged("rule-a", "지킴"), judged("rule-gone", "어김")],
    { key: "sample-notes", rules: ["rule-a", "rule-c"] },
  );
  const silent = projectOf([], { key: "sample-empty", rules: ["rule-d"] });

  it("두 수를 더하고, 이름이 같은 규칙은 한 번만 세고, 없어진 규칙은 준수율에만 넣는다", () => {
    expect(buildVerdicts([shop, notes, silent], false).totals).toEqual({
      verdicts: { kept: 10, violated: 2, projects: 2 },
      judged: { value: 2, listed: 4 },
    });
  });

  context("판정이 하나도 없는 경우", () => {
    it("둘 다 기록 없음이다", () => {
      expect(buildVerdicts([silent], false).totals).toEqual({
        verdicts: { none: "no-record" },
        judged: { none: "no-record" },
      });
    });
  });

  context("고른 기간의 규칙 기록을 못 읽은 경우", () => {
    it("읽힌 판정이 있어도 프로젝트와 합계가 모두 못 읽음이다", () => {
      const { projects, totals } = buildVerdicts([shop, silent], true);

      expect([...projects.values()]).toEqual([
        { none: "unreadable" },
        { none: "unreadable" },
      ]);
      expect(totals).toEqual({
        verdicts: { none: "unreadable" },
        judged: { none: "unreadable" },
      });
    });
  });
});

describe("고른 기간에 걸리는 못 읽은 규칙 기록", () => {
  const week = periodRangeOf("2026-12-19", 7);
  const month = periodRangeOf("2026-12-19", 30);
  const files = (...names: string[]) => ({ folder: false, files: names });

  it("기간에 걸리는 달의 파일만 본다", () => {
    expect(isUnreadIn(files(), week)).toBe(false);
    expect(isUnreadIn(files("2026-12.jsonl"), week)).toBe(true);
    expect(isUnreadIn(files("2026-11.jsonl"), week)).toBe(false);
    expect(isUnreadIn(files("2026-11.jsonl"), month)).toBe(true);
    expect(isUnreadIn(files("2027-01.jsonl"), month)).toBe(false);
  });

  it("폴더와 이름으로 달을 모르는 파일은 어느 기간에나 걸린다", () => {
    expect(isUnreadIn({ folder: true, files: [] }, week)).toBe(true);
    expect(isUnreadIn(files("sample.jsonl"), week)).toBe(true);
  });
});
