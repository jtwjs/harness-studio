import { describe, expect, it } from "bun:test";
import {
  december,
  mainFile,
  passed,
  violationOf,
} from "../../fixtures/session-events.ts";
import type { Judgment } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import { readRange } from "./range-records.ts";
import { gatherRuleDrift, ruleGroupOf } from "./rule-drift.ts";

type Input = Parameters<typeof readRange>[0];

let calls = 0;
const judged = (
  rule: string,
  result: Judgment["result"],
  branch: string | null,
  over: Partial<Judgment> = {},
): Judgment => {
  calls += 1;

  return {
    ...violationOf(rule, december(3, 0)),
    call: `judge-${calls}`,
    result,
    branch,
    ...over,
  };
};

const workedOn = (branch: string, session = `session-${branch}`) =>
  mainFile(passed(`${session}-call`, december(2, 0), { branch }), session);

const driftOf = (over: Partial<Input>) =>
  Object.fromEntries(
    gatherRuleDrift(
      readRange({
        range: { fromMs: december(2, 0), toMs: december(5, 0) },
        files: [workedOn("feature/a"), workedOn("feature/b")],
        denies: [],
        hookLines: [],
        titles: new Map(),
        baseBranches: ["main"],
        judgments: [],
        now: new Date(2026, 11, 20),
        ...over,
      }),
    ).map(({ rule, drifted, seen }) => [
      rule,
      { drifted: [...drifted].toSorted(), seen: [...seen].toSorted() },
    ]),
  );

describe("규칙마다의 어긋난 작업과 판정한 작업", () => {
  context("브랜치 둘에서 판정했고 한 곳에서만 어긴 경우", () => {
    it("판정한 작업은 둘이고 어긋난 작업은 하나다", () => {
      const drift = driftOf({
        judgments: [
          judged("rule-a", "어김", "feature/a"),
          judged("rule-a", "지킴", "feature/b"),
          judged("rule-b", "지킴", "feature/b"),
        ],
      });

      expect(drift).toEqual({
        "rule-a": {
          drifted: ["b:feature/a"],
          seen: ["b:feature/a", "b:feature/b"],
        },
        "rule-b": { drifted: [], seen: ["b:feature/b"] },
      });
    });
  });

  context("한 작업을 세션 둘에서 판정한 경우", () => {
    it("작업 하나로 센다", () => {
      const drift = driftOf({
        files: [workedOn("feature/a", "one"), workedOn("feature/a", "two")],
        judgments: [
          judged("rule-a", "어김", "feature/a", { session: "one" }),
          judged("rule-a", "어김", "feature/a", { session: "two" }),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: ["b:feature/a"],
        seen: ["b:feature/a"],
      });
    });
  });

  context("같은 작업에 위반과 지킴이 다 있는 경우", () => {
    it("두 곳에 한 번씩 든다", () => {
      const drift = driftOf({
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "어김", "feature/a"),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: ["b:feature/a"],
        seen: ["b:feature/a"],
      });
    });
  });

  context("해당 없음과 모름만 있는 작업이 섞인 경우", () => {
    it("그 작업은 판정한 작업으로 세지 않는다", () => {
      const drift = driftOf({
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "해당없음", "feature/b"),
          judged("rule-a", "모름", "feature/b"),
        ],
      });

      expect(drift["rule-a"]).toEqual({ drifted: [], seen: ["b:feature/a"] });
    });
  });

  context("기준 브랜치의 세션에서 판정했거나 작업을 모르는 경우", () => {
    it("어느 쪽에도 넣지 않는다", () => {
      const drift = driftOf({
        files: [workedOn("feature/a"), workedOn("main")],
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "어김", "main", { session: "session-main" }),
          judged("rule-a", "어김", null, { session: null }),
          judged("rule-a", "어김", "feature/gone"),
        ],
      });

      expect(drift["rule-a"]).toEqual({ drifted: [], seen: ["b:feature/a"] });
    });
  });

  context("범위 밖의 판정이 있는 경우", () => {
    it("넣지 않는다", () => {
      const before = december(1, 0);
      const drift = driftOf({
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "어김", "feature/b", {
            t: new Date(before).toISOString(),
            atMs: before,
          }),
        ],
      });

      expect(drift["rule-a"]).toEqual({ drifted: [], seen: ["b:feature/a"] });
    });
  });
});

describe("규칙의 묶음", () => {
  const counts = { violated: 0, kept: 0, notApplicable: 0, unknown: 0 };

  it.each([
    ["not-judged", { none: "no-record" }],
    ["violated", { ...counts, violated: 1, kept: 9 }],
    ["kept", { ...counts, kept: 1, notApplicable: 5 }],
    ["never-hit", { ...counts, notApplicable: 5, unknown: 1 }],
  ] as const)("판정의 수로 가른다: %s", (group, judgments) => {
    expect(ruleGroupOf(judgments)).toBe(group);
  });
});
