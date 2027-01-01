import { describe, expect, it } from "bun:test";
import { factsOf } from "../../fixtures/session-facts.ts";
import type { RuleRow } from "../contract.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import type { Judgment, Load } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import { buildRuleRows } from "./rule-rows.ts";

const NO_RECORD = { none: "no-record" } as const;
const AT = "2026-12-01T10:00:00+09:00";

const TWO_SESSIONS = factsOf({ "sess-0001": {}, "sess-0002": {} });

const judgment = (over: Partial<Judgment> = {}): Judgment => ({
  t: AT,
  atMs: Date.parse(AT),
  repo: "sample-repo",
  session: "sess-0001",
  stage: "구현",
  rule: "sample-rule",
  result: "어김",
  call: "agent-01",
  nth: 1,
  branch: "feature/sample",
  where: null,
  ...over,
});

const load = (over: Partial<Load> = {}): Load => ({
  t: AT,
  atMs: Date.parse(AT),
  repo: "sample-repo",
  session: "sess-0001",
  again: false,
  file: ".claude/rules/sample.md",
  ...over,
});

const repoRules = (
  repo: string,
  rules: Record<string, "must" | "recommended">,
): RepoRules => ({
  repo,
  root: `/work/${repo}`,
  rules: Object.entries(rules).map(([id, strength]) => ({
    id,
    strength,
    file: "sample.md",
    text: null,
  })),
});

const buildRules = (input: Partial<Parameters<typeof buildRuleRows>[0]>) =>
  buildRuleRows({
    judgments: [],
    loads: [],
    repoRules: [repoRules("sample-repo", { "sample-rule": "must" })],
    sessions: TWO_SESSIONS,
    repoOf: ({ repo }) => repo,
    range: { fromMs: -Infinity, toMs: Infinity },
    drifts: [],
    firstJudgedMs: Date.parse(AT),
    ...input,
  });

describe("글 규칙의 줄 만들기", () => {
  context("규칙 파일에는 있고 기록이 없는 규칙인 경우", () => {
    it("수를 0이 아니라 기록 없음으로 낸다", () => {
      const { rows, totals, details } = buildRules({
        firstJudgedMs: null,
      });

      expect(rows).toEqual([
        {
          kind: "rule",
          id: "sample-rule",
          strength: "must",
          status: "no-record",
          reason: { key: "no-record", n: null },
          blocked: NO_RECORD,
          againInSession: NO_RECORD,
          sessions: NO_RECORD,
          ran: null,
          skipped: null,
          unseen: null,
          blockedRate: null,
          judgments: NO_RECORD,
          violationRate: NO_RECORD,
          noSession: 0,
          group: "not-judged",
          drifted: NO_RECORD,
          blockedAt: [],
          guessed: 0,
          byProject: [],
          blockedEver: null,
          violatedAt: [],
          judgedAt: [],
          judgedEver: NO_RECORD,
          files: ["sample.md"],
          test: { blocked: 0, judged: 0 },
        },
      ]);
      expect(totals).toEqual({ must: NO_RECORD, recommended: NO_RECORD });
      expect(details.get("sample-rule")).toEqual({ pairs: [] });
    });
  });

  context("어김과 지킴과 해당 없음과 모름이 섞인 경우", () => {
    it("어김과 지킴만 분모에 넣고 나머지 둘은 따로 낸다", () => {
      const { rows } = buildRules({
        judgments: [
          judgment({ call: "a", result: "어김" }),
          judgment({ call: "b", result: "지킴" }),
          judgment({ call: "c", result: "지킴" }),
          judgment({ call: "d", result: "해당없음" }),
          judgment({ call: "e", result: "모름" }),
        ],
      });

      expect(rows[0]?.judgments).toEqual({
        violated: 1,
        kept: 2,
        notApplicable: 1,
        unknown: 1,
      });
      expect(rows[0]?.violationRate).toEqual({ part: 1, whole: 3 });
    });
  });

  context("판정이 모두 해당 없음이나 모름인 경우", () => {
    it("판정의 수를 내고 위반율은 기록 없음이 아니라 0 가운데 0으로 낸다", () => {
      const { rows } = buildRules({
        judgments: [
          judgment({ call: "a", result: "해당없음" }),
          judgment({ call: "b", result: "해당없음" }),
          judgment({ call: "c", result: "모름" }),
        ],
      });

      expect(rows[0]).toMatchObject({
        judgments: { violated: 0, kept: 0, notApplicable: 2, unknown: 1 },
        violationRate: { part: 0, whole: 0 },
      });
    });
  });

  context("한 번 부른 판정에서 같은 규칙의 어김이 두 자리에 난 경우", () => {
    it("판정 하나로 센다", () => {
      const { rows } = buildRules({
        judgments: [
          judgment(),
          judgment(),
          judgment({ nth: 2, result: "지킴" }),
        ],
      });

      expect(rows[0]?.judgments).toEqual({
        violated: 1,
        kept: 1,
        notApplicable: 0,
        unknown: 0,
      });
    });
  });

  context(
    "꼭 지킬 규칙과 권함과 규칙 파일에 없는 규칙의 판정이 있는 경우",
    () => {
      it("합계를 둘로 가르고 구분을 모르는 판정은 넣지 않는다", () => {
        const { rows, totals } = buildRules({
          judgments: [
            judgment({ rule: "rule-must" }),
            judgment({ rule: "rule-should", result: "지킴" }),
            judgment({ rule: "rule-gone", result: "지킴" }),
          ],
          repoRules: [
            repoRules("sample-repo", {
              "rule-must": "must",
              "rule-should": "recommended",
            }),
          ],
        });

        expect(rows.map(({ id, strength }) => [id, strength])).toEqual([
          ["rule-gone", null],
          ["rule-must", "must"],
          ["rule-should", "recommended"],
        ]);
        expect(totals).toEqual({
          must: { violated: 1, kept: 0, notApplicable: 0, unknown: 0 },
          recommended: { violated: 0, kept: 1, notApplicable: 0, unknown: 0 },
        });
      });
    },
  );

  context(
    "두 레포에 같은 규칙 id가 있고 구분이 다르며 판정이 레포마다 있는 경우",
    () => {
      it("한 줄로 내고 합계는 레포마다의 구분으로 가른다", () => {
        const { rows, totals } = buildRules({
          judgments: [
            judgment({ call: "a" }),
            judgment({ call: "b", repo: "other-repo", result: "지킴" }),
            judgment({ call: "c", repo: "other-repo", result: "지킴" }),
          ],
          repoRules: [
            repoRules("sample-repo", { "sample-rule": "recommended" }),
            repoRules("other-repo", { "sample-rule": "must" }),
          ],
        });

        expect(rows.map(({ id, strength }) => [id, strength])).toEqual([
          ["sample-rule", "must"],
        ]);
        expect(totals).toEqual({
          must: { violated: 0, kept: 2, notApplicable: 0, unknown: 0 },
          recommended: { violated: 1, kept: 0, notApplicable: 0, unknown: 0 },
        });
      });
    },
  );

  context(
    "기록에 적힌 레포 이름과 세션의 작업 폴더가 가리키는 레포가 다른 경우",
    () => {
      it("작업 폴더가 가리키는 레포로 센다", () => {
        const { totals } = buildRules({
          judgments: [judgment({ repo: "other-repo" })],
          repoRules: [
            repoRules("sample-repo", { "sample-rule": "recommended" }),
            repoRules("other-repo", { "sample-rule": "must" }),
          ],
          repoOf: () => "sample-repo",
        });

        expect(totals.recommended).toEqual({
          violated: 1,
          kept: 0,
          notApplicable: 0,
          unknown: 0,
        });
      });
    },
  );

  context("한 번 부른 판정에서 규칙 여럿이 같이 어긋난 경우", () => {
    it("같이 어긴 규칙을 수가 큰 차례로 낸다", () => {
      const { details } = buildRules({
        judgments: [
          judgment({ call: "a" }),
          judgment({ call: "a", rule: "rule-once" }),
          judgment({ call: "a", rule: "rule-twice" }),
          judgment({ call: "a", rule: "rule-kept", result: "지킴" }),
          judgment({ call: "b" }),
          judgment({ call: "b", rule: "rule-twice" }),
          judgment({ call: "c", rule: "rule-once" }),
        ],
      });

      expect(details.get("sample-rule")?.pairs).toEqual([
        { id: "rule-twice", together: 2 },
        { id: "rule-once", together: 1 },
      ]);
    });
  });

  context("시험 세션의 판정과 세션을 가리지 못하는 판정이 섞인 경우", () => {
    it("시험은 따로 세고 가리지 못한 줄은 기본 수에 넣고 센다", () => {
      const { rows, undividedLines } = buildRules({
        judgments: [
          judgment({ call: "a", session: "sess-test" }),
          judgment({ call: "a", session: "sess-test" }),
          judgment({ call: "b", session: "sess-gone", result: "지킴" }),
        ],
        sessions: factsOf({ "sess-test": { test: true } }),
      });

      expect(rows[0]?.test).toEqual({ blocked: 0, judged: 2 });
      expect(rows[0]?.judgments).toEqual({
        violated: 0,
        kept: 1,
        notApplicable: 0,
        unknown: 0,
      });
      expect(undividedLines).toBe(1);
    });
  });

  context("고른 기간의 앞과 뒤에도 판정이 있는 경우", () => {
    const day = (date: number) => Date.UTC(2026, 11, date);
    const judgedOn = (date: number, over: Partial<Judgment> = {}) =>
      judgment({
        t: new Date(day(date)).toISOString(),
        atMs: day(date),
        call: `agent-${date}`,
        ...over,
      });
    const judgments = [
      judgedOn(12),
      judgedOn(11, { result: "지킴" }),
      judgedOn(10),
      judgedOn(9),
      judgedOn(13),
    ];
    const range = { fromMs: day(10), toMs: day(13) };
    const isoOf = (date: number) => new Date(day(date)).toISOString();

    it("기간 안의 것만 세고 때를 이른 것부터 낸다", () => {
      const { rows, totals } = buildRules({
        judgments,
        range,
        firstJudgedMs: day(9),
      });

      expect(rows[0]).toMatchObject({
        group: "violated",
        judgments: { violated: 2, kept: 1, notApplicable: 0, unknown: 0 },
        violationRate: { part: 2, whole: 3 },
        violatedAt: [isoOf(10), isoOf(12)],
        judgedAt: [isoOf(10), isoOf(11), isoOf(12)],
      });
      expect(totals.must).toEqual({
        violated: 2,
        kept: 1,
        notApplicable: 0,
        unknown: 0,
      });
    });

    it("기간 밖까지 센 판정의 수를 따로 낸다", () => {
      const { rows } = buildRules({
        judgments,
        range,
        firstJudgedMs: day(9),
      });

      expect(rows[0]?.judgedEver).toEqual({ value: 5 });
    });

    context("기간이 기록의 시작보다 앞인 경우", () => {
      it("0이 아니라 기록 없음이다", () => {
        const { rows } = buildRules({
          judgments,
          range: { fromMs: day(1), toMs: day(9) },
          firstJudgedMs: day(9),
        });

        expect(rows[0]).toMatchObject({
          group: "not-judged",
          judgments: NO_RECORD,
          drifted: NO_RECORD,
          violatedAt: [],
          judgedAt: [],
          judgedEver: { value: 5 },
        });
      });
    });
  });

  context("프로젝트 둘에 그 규칙의 어긋난 브랜치가 있는 경우", () => {
    it("브랜치의 이름이 같아도 프로젝트마다의 수를 더한다", () => {
      const { rows } = buildRules({
        judgments: [judgment()],
        drifts: [
          {
            rule: "sample-rule",
            drifted: new Set(["feature/a"]),
            seen: new Set(["feature/a", "feature/b"]),
            leftOut: 0,
          },
          {
            rule: "sample-rule",
            drifted: new Set(["feature/a"]),
            seen: new Set(["feature/a"]),
            leftOut: 0,
          },
          {
            rule: "other-rule",
            drifted: new Set(["feature/a"]),
            seen: new Set(["feature/a"]),
            leftOut: 0,
          },
        ],
      });

      expect(rows[0]?.drifted).toEqual({ part: 2, whole: 3 });
    });
  });

  context("브랜치를 세지 못한 경우", () => {
    it("판정은 세고 어긋난 브랜치는 기록 없음으로 낸다", () => {
      const { rows } = buildRules({
        judgments: [judgment()],
        drifts: NO_RECORD,
      });

      expect(rows[0]).toMatchObject({
        group: "violated",
        judgments: { violated: 1 },
        drifted: NO_RECORD,
      });
    });
  });

  context("레포 둘의 같은 이름인 파일과 다른 파일에 규칙이 있는 경우", () => {
    it("파일의 이름을 겹치지 않게 낸다", () => {
      const inFile = (repo: string, file: string) => {
        const { rules, ...rest } = repoRules(repo, { "sample-rule": "must" });

        return { ...rest, rules: rules.map((rule) => ({ ...rule, file })) };
      };
      const { rows } = buildRules({
        repoRules: [
          inFile("sample-repo", "b.md"),
          inFile("other-repo", "b.md"),
          inFile("third-repo", "a.md"),
        ],
      });

      expect(rows[0]?.files.toSorted()).toEqual(["a.md", "b.md"]);
    });
  });

  describe("상태 가르기", () => {
    const cases: {
      when: string;
      input: Parameters<typeof buildRules>[0];
      status: RuleRow["status"];
      reason: RuleRow["reason"];
    }[] = [
      {
        when: "지킨 판정만 있는 경우",
        input: { judgments: [judgment({ result: "지킴" })] },
        status: "never-hit",
        reason: { key: "never-hit", n: 1 },
      },
      {
        when: "어긴 판정이 있는 경우",
        input: { judgments: [judgment()] },
        status: "watching",
        reason: { key: "watching-other", n: null },
      },
      {
        when: "모름과 해당 없음뿐인 경우",
        input: {
          judgments: [
            judgment({ call: "a", result: "모름" }),
            judgment({ call: "b", result: "해당없음" }),
          ],
          loads: [load()],
        },
        status: "watching",
        reason: { key: "watching-unknown-only", n: 2 },
      },
      {
        when: "규칙 파일이 실리기만 한 경우",
        input: {
          loads: [
            load(),
            load({ again: true }),
            load({ file: ".claude/rules/other.md" }),
            load({ repo: "other-repo" }),
          ],
        },
        status: "watching",
        reason: { key: "watching-loaded-only", n: 2 },
      },
    ];

    for (const { when, input, status, reason } of cases) {
      context(when, () => {
        it(`${String(status)} 갈래로 낸다`, () => {
          const { rows } = buildRules(input);

          expect(rows[0]).toMatchObject({ status, reason });
        });
      });
    }
  });
});
