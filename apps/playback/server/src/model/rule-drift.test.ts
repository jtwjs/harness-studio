import { describe, expect, it } from "bun:test";
import {
  december,
  mainFile,
  passed,
  violationOf,
} from "../../fixtures/session-events.ts";
import type { HookLine } from "../sources/hook-log.ts";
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

const onTrack = (session: string, track: string): HookLine => ({
  at: new Date(december(2, 0)).toISOString(),
  atMs: december(2, 0),
  repo: "sample-repo",
  hook: "sample-hook",
  outcome: "passed",
  word: "pass",
  session,
  test: false,
  call: `${session}-call`,
  branch: null,
  stage: null,
  stageBy: null,
  mainRepo: null,
  track,
});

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
    ).map(({ rule, drifted, seen, leftOut }) => [
      rule,
      {
        drifted: [...drifted].toSorted(),
        seen: [...seen].toSorted(),
        leftOut,
      },
    ]),
  );

describe("규칙마다의 어긋난 브랜치와 판정한 브랜치", () => {
  context("브랜치 둘에서 판정했고 한 곳에서만 어긴 경우", () => {
    it("판정한 브랜치는 둘이고 어긋난 브랜치는 하나다", () => {
      const drift = driftOf({
        judgments: [
          judged("rule-a", "어김", "feature/a"),
          judged("rule-a", "지킴", "feature/b"),
          judged("rule-b", "지킴", "feature/b"),
        ],
      });

      expect(drift).toEqual({
        "rule-a": {
          drifted: ["feature/a"],
          seen: ["feature/a", "feature/b"],
          leftOut: 0,
        },
        "rule-b": { drifted: [], seen: ["feature/b"], leftOut: 0 },
      });
    });
  });

  context("한 브랜치를 세션 둘에서 판정한 경우", () => {
    it("브랜치 하나로 센다", () => {
      const drift = driftOf({
        files: [workedOn("feature/a", "one"), workedOn("feature/a", "two")],
        judgments: [
          judged("rule-a", "어김", "feature/a", { session: "one" }),
          judged("rule-a", "어김", "feature/a", { session: "two" }),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: ["feature/a"],
        seen: ["feature/a"],
        leftOut: 0,
      });
    });
  });

  context("같은 브랜치에 위반과 지킴이 다 있는 경우", () => {
    it("두 곳에 한 번씩 든다", () => {
      const drift = driftOf({
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "어김", "feature/a"),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: ["feature/a"],
        seen: ["feature/a"],
        leftOut: 0,
      });
    });
  });

  context("해당 없음과 모름만 있는 브랜치가 섞인 경우", () => {
    it("그 브랜치는 판정한 브랜치로 세지 않는다", () => {
      const drift = driftOf({
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "해당없음", "feature/b"),
          judged("rule-a", "모름", "feature/b"),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: [],
        seen: ["feature/a"],
        leftOut: 0,
      });
    });
  });

  context("기준 브랜치에서 판정했거나 브랜치를 모르는 경우", () => {
    it("두 집합에 넣지 않고 위반과 지킴만 빠진 수로 센다", () => {
      const drift = driftOf({
        files: [workedOn("feature/a", "one")],
        judgments: [
          judged("rule-a", "지킴", "feature/a"),
          judged("rule-a", "어김", "main"),
          judged("rule-a", "어김", null, { session: "one" }),
          judged("rule-a", "지킴", "HEAD", { session: "one" }),
          judged("rule-a", "해당없음", "main"),
          judged("rule-a", "모름", null),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: [],
        seen: ["feature/a"],
        leftOut: 3,
      });
    });
  });

  context("그 브랜치의 행동이 기록에 없는 경우", () => {
    it("판정의 브랜치로 센다", () => {
      const drift = driftOf({
        judgments: [judged("rule-a", "어김", "feature/gone")],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: ["feature/gone"],
        seen: ["feature/gone"],
        leftOut: 0,
      });
    });
  });

  context("트랙 하나의 브랜치 넷에서 판정한 경우", () => {
    it("갈래 브랜치는 앞 이름에 합치고 나머지는 브랜치마다 센다", () => {
      const branches = ["feature/a", "feature/a--be", "feature/b", "feature/c"];
      const drift = driftOf({
        files: branches.map((branch) => workedOn(branch)),
        hookLines: branches.map((branch) =>
          onTrack(`session-${branch}`, "sample-track"),
        ),
        judgments: [
          judged("rule-a", "어김", "feature/a"),
          judged("rule-a", "지킴", "feature/a--be"),
          judged("rule-a", "지킴", "feature/b"),
          judged("rule-a", "해당없음", "feature/c"),
        ],
      });

      expect(drift["rule-a"]).toEqual({
        drifted: ["feature/a"],
        seen: ["feature/a", "feature/b"],
        leftOut: 0,
      });
    });
  });

  context("갈래 브랜치의 앞 이름이 판정에만 있는 경우", () => {
    it("앞 이름에 합친다", () => {
      const drift = driftOf({
        files: [],
        judgments: [
          judged("rule-a", "어김", "feature/a--be"),
          judged("rule-b", "지킴", "feature/a"),
        ],
      });

      expect(drift["rule-a"]?.seen).toEqual(["feature/a"]);
    });
  });

  context(
    "갈래 브랜치의 앞 이름이 기간 밖의 해당 없음 판정에만 있는 경우",
    () => {
      it("앞 이름에 합친다", () => {
        const before = december(1, 0);
        const drift = driftOf({
          files: [],
          judgments: [
            judged("rule-a", "어김", "feature/a--be"),
            judged("rule-b", "해당없음", "feature/a", {
              t: new Date(before).toISOString(),
              atMs: before,
            }),
          ],
        });

        expect(drift["rule-a"]?.drifted).toEqual(["feature/a"]);
      });
    },
  );

  context("갈래 브랜치의 앞 이름이 어디에도 없거나 기준 브랜치인 경우", () => {
    it.each(["feature/x--be", "main--be"])(
      "자기 이름으로 센다: %s",
      (branch) => {
        const drift = driftOf({
          files: [workedOn("main")],
          judgments: [judged("rule-a", "어김", branch)],
        });

        expect(drift["rule-a"]?.drifted).toEqual([branch]);
      },
    );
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

      expect(drift["rule-a"]).toEqual({
        drifted: [],
        seen: ["feature/a"],
        leftOut: 0,
      });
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
