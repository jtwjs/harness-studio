import { describe, expect, test } from "bun:test";
import type { RuleRow } from "../contract.ts";
import type { HookLine, HookOutcome } from "../sources/hook-log.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import type { Deny, Judgment, Load } from "../sources/rule-log.ts";
import {
  buildHookRows,
  buildRuleRows,
  createHookOf,
  type SessionFacts,
} from "./rules.ts";

const NO_RECORD = { none: "no-record" } as const;
const AT = "2026-12-01T10:00:00+09:00";

let nextCall = 0;

const deny = (over: Partial<Deny> = {}): Deny => {
  nextCall += 1;

  return {
    t: AT,
    atMs: Date.parse(AT),
    repo: "sample-repo",
    session: "sess-0001",
    rule: "sample-guard/pattern-a",
    tool: "Bash",
    call: `call-${nextCall}`,
    branch: "feature/sample",
    dir: "sample-repo",
    hook: "sample-guard",
    origin: null,
    harness: "0.0.0",
    ...over,
  };
};

const hookLines = (
  count: number,
  outcome: HookOutcome,
  over: Partial<HookLine> = {},
): HookLine[] =>
  Array.from({ length: count }, () => ({
    at: "2026-12-01T10:00:00",
    atMs: Date.parse(AT),
    repo: "sample-repo",
    hook: "sample-guard",
    outcome,
    word: outcome,
    session: "sess-0001",
    test: false,
    ...over,
  }));

const factsOf = (
  sessions: Record<string, { test?: boolean; messages?: [string, string][] }>,
): SessionFacts =>
  new Map(
    Object.entries(sessions).map(([session, { test = false, messages }]) => [
      session,
      { test, messageOf: new Map(messages) },
    ]),
  );

const TWO_SESSIONS = factsOf({ "sess-0001": {}, "sess-0002": {} });

const build = (input: {
  denies?: Deny[];
  hookLines?: HookLine[];
  sessions?: SessionFacts;
  hasRuleLog?: boolean;
}) =>
  buildHookRows({
    denies: [],
    hookLines: [],
    sessions: TWO_SESSIONS,
    hasRuleLog: true,
    ...input,
  });

const rowOf = (rows: RuleRow[], id: string) =>
  rows.find((row) => row.kind === "hook" && row.id === id);

describe("훅의 줄 만들기", () => {
  describe("한 훅이 대상을 열 번 보고 두 번 막았고 건너뛴 줄 다섯과 시험 줄 하나가 섞인 경우", () => {
    test("돈 횟수 10과 막은 횟수 2와 건너뛴 수 5를 낸다", () => {
      const { rows } = build({
        denies: [deny(), deny({ session: "sess-0002" })],
        hookLines: [
          ...hookLines(6, "passed"),
          ...hookLines(1, "asked"),
          ...hookLines(1, "noticed"),
          ...hookLines(2, "blocked"),
          ...hookLines(5, "skipped"),
          ...hookLines(3, "unseen"),
          ...hookLines(1, "passed", { session: null, test: true }),
        ],
      });

      expect(rows).toEqual([
        {
          kind: "hook",
          id: "sample-guard",
          strength: null,
          status: "again-across-sessions",
          reason: { key: "again-across-sessions", n: 2 },
          blocked: { value: 2 },
          againInSession: { value: 0 },
          sessions: { value: 2 },
          ran: { value: 10 },
          skipped: { value: 5 },
          unseen: { value: 3 },
          blockedRate: { part: 2, whole: 10 },
          noSession: 0,
          daily: [],
          test: { blocked: 0, judged: 0 },
        },
      ]);
    });
  });

  describe("훅 기록에 그 훅의 줄이 없는 경우", () => {
    test("돈 횟수와 비율을 0이 아니라 기록 없음으로 낸다", () => {
      const { rows } = build({ denies: [deny()] });

      expect(rowOf(rows, "sample-guard")).toMatchObject({
        blocked: { value: 1 },
        ran: NO_RECORD,
        skipped: NO_RECORD,
        unseen: NO_RECORD,
        blockedRate: NO_RECORD,
      });
    });
  });

  describe("규칙 기록에서 읽은 줄이 하나도 없는 경우", () => {
    test("막은 횟수를 기록 없음으로 내고 한 번도 안 걸렸다고 하지 않는다", () => {
      const { rows } = build({
        hookLines: hookLines(3, "passed"),
        hasRuleLog: false,
      });

      expect(rowOf(rows, "sample-guard")).toMatchObject({
        blocked: NO_RECORD,
        againInSession: NO_RECORD,
        sessions: NO_RECORD,
        ran: { value: 3 },
        status: "watching",
        reason: { key: "watching-other", n: null },
      });
    });
  });

  describe("거절 줄을 훅에 잇기", () => {
    describe("한 줄은 훅 이름 키로, 다른 줄은 규칙 값으로 같은 훅을 가리키는 경우", () => {
      test("훅 한 줄에 막은 횟수 2를 내고 훅 모름 줄은 없다", () => {
        const { rows } = build({
          denies: [
            deny({ rule: "sample-pattern-id", hook: "sample-guard" }),
            deny({ rule: "sample-guard", hook: null }),
          ],
        });

        expect(rows.map(({ kind, id }) => [kind, id])).toEqual([
          ["hook", "sample-guard"],
        ]);
        expect(rows[0]?.blocked).toEqual({ value: 2 });
      });
    });

    describe("훅 이름 키가 없고 규칙 값에 훅 이름과 상세가 같이 든 경우", () => {
      test("빗금 앞의 이름으로 잇는다", () => {
        const { rows } = build({
          denies: [
            deny({ rule: "other-guard/pattern-a", hook: null }),
            deny({ rule: "other-guard/pattern-b", hook: null }),
          ],
        });

        expect(rowOf(rows, "other-guard")?.blocked).toEqual({ value: 2 });
      });
    });

    describe("규칙 값이 훅 기록에만 나온 훅 이름인 경우", () => {
      test("그 훅에 잇는다", () => {
        const { rows } = build({
          denies: [deny({ rule: "sample-guard", hook: null })],
          hookLines: hookLines(1, "blocked"),
        });

        expect(rows).toHaveLength(1);
        expect(rowOf(rows, "sample-guard")?.blocked).toEqual({ value: 1 });
      });
    });

    describe("어느 훅의 것인지 알 수 없는 거절 줄이 둘인 경우", () => {
      test("훅 모름 한 줄에 막은 횟수만 낸다", () => {
        const { rows } = build({
          denies: [
            deny({ rule: "pattern-id-a", hook: null }),
            deny({ rule: "pattern-id-b", hook: null }),
          ],
        });

        expect(rows).toEqual([
          {
            kind: "hook-unknown",
            id: "",
            strength: null,
            status: null,
            reason: null,
            blocked: { value: 2 },
            againInSession: NO_RECORD,
            sessions: NO_RECORD,
            ran: NO_RECORD,
            skipped: NO_RECORD,
            unseen: NO_RECORD,
            blockedRate: NO_RECORD,
            noSession: 0,
            daily: [],
            test: { blocked: 0, judged: 0 },
          },
        ]);
      });
    });

    describe("플러그인의 것이 아닌 훅이 막은 줄인 경우", () => {
      test("어느 줄에도 세지 않는다", () => {
        const project = deny({ origin: "project", hook: "project-hook" });
        const { rows } = build({ denies: [project] });

        expect(rows).toEqual([]);
        expect(
          createHookOf({ denies: [project], hookLines: [] })(project),
        ).toBeNull();
      });
    });
  });

  describe("막힘을 세기", () => {
    describe("한 세션에서 다른 메시지로 두 번, 다른 세션에서 한 번 막은 경우", () => {
      test("다시 막힌 횟수 1과 막힌 세션 수 2를 따로 낸다", () => {
        const { rows } = build({
          denies: [
            deny({ call: "a" }),
            deny({ call: "b" }),
            deny({ call: "c", session: "sess-0002" }),
          ],
          sessions: factsOf({
            "sess-0001": {
              messages: [
                ["a", "msg-1"],
                ["b", "msg-2"],
              ],
            },
            "sess-0002": { messages: [["c", "msg-3"]] },
          }),
        });

        expect(rowOf(rows, "sample-guard")).toMatchObject({
          blocked: { value: 3 },
          againInSession: { value: 1 },
          sessions: { value: 2 },
        });
      });
    });

    describe("한 메시지에서 셋이 같이 막히고 메시지를 모르는 줄이 둘 있는 경우", () => {
      test("같이 막힌 셋은 한 번으로, 모르는 줄은 줄마다 한 번으로 센다", () => {
        const { rows } = build({
          denies: [
            deny({ call: "a" }),
            deny({ call: "b", rule: "sample-guard/pattern-b" }),
            deny({ call: "c" }),
            deny({ call: null }),
            deny({ call: "not-in-session" }),
          ],
          sessions: factsOf({
            "sess-0001": {
              messages: [
                ["a", "msg-1"],
                ["b", "msg-1"],
                ["c", "msg-1"],
              ],
            },
          }),
        });

        expect(rowOf(rows, "sample-guard")).toMatchObject({
          blocked: { value: 3 },
          againInSession: { value: 2 },
          sessions: { value: 1 },
        });
      });
    });

    describe("세션 칸이 없는 거절 줄이 있는 경우", () => {
      test("막은 횟수에는 넣고 세션으로 세는 수에는 넣지 않는다", () => {
        const { rows } = build({
          denies: [deny(), deny({ session: null }), deny({ session: null })],
        });

        expect(rowOf(rows, "sample-guard")).toMatchObject({
          blocked: { value: 3 },
          againInSession: { value: 0 },
          sessions: { value: 1 },
          noSession: 2,
        });
      });
    });
  });

  describe("시험 가르기", () => {
    describe("임시 폴더에서 시작한 세션의 거절 줄이 섞인 경우", () => {
      test("시험으로 따로 세고 기본 수에 넣지 않는다", () => {
        const { rows, undividedLines } = build({
          denies: [
            deny(),
            deny({ session: "sess-test" }),
            deny({ session: "sess-test" }),
          ],
          sessions: factsOf({ "sess-0001": {}, "sess-test": { test: true } }),
        });

        expect(rowOf(rows, "sample-guard")).toMatchObject({
          blocked: { value: 1 },
          againInSession: { value: 0 },
          sessions: { value: 1 },
          test: { blocked: 2, judged: 0 },
        });
        expect(undividedLines).toBe(0);
      });
    });

    describe("세션 기록이 없어 시험인지 가리지 못하는 거절 줄이 있는 경우", () => {
      test("기본 수에 넣고 가리지 못한 줄로 센다", () => {
        const { rows, undividedLines } = build({
          denies: [
            deny(),
            deny({ session: "sess-gone" }),
            deny({ session: null }),
          ],
        });

        expect(rowOf(rows, "sample-guard")?.blocked).toEqual({ value: 3 });
        expect(undividedLines).toBe(2);
      });
    });
  });

  describe("목록에 넣지 않는 훅", () => {
    describe("기록만 남기는 훅과 호출을 보지 않는 훅과 호출을 막는 훅의 줄이 있는 경우", () => {
      test("막는 훅만 줄로 내고 나머지는 이름과 줄 수를 따로 낸다", () => {
        const { rows, offListHooks } = build({
          hookLines: [
            ...hookLines(2, "passed", { hook: "rule-log-observe" }),
            ...hookLines(1, "passed", {
              hook: "rule-log-observe",
              session: null,
              test: true,
            }),
            ...hookLines(3, "passed", { hook: "auto-format" }),
            ...hookLines(4, "passed"),
          ],
        });

        expect(rows.map(({ id }) => id)).toEqual(["sample-guard"]);
        expect(rows[0]?.ran).toEqual({ value: 4 });
        expect(offListHooks).toEqual([
          { name: "auto-format", lines: 3, inTable: true },
          { name: "rule-log-observe", lines: 2, inTable: true },
        ]);
      });
    });

    describe("표에 없지만 기록만 남기는 훅의 이름 꼴인 경우", () => {
      test("표에 없는 이름이라는 표시를 붙여 따로 낸다", () => {
        const { rows, offListHooks } = build({
          hookLines: hookLines(1, "unseen", { hook: "rule-log-brand-new" }),
        });

        expect(rows).toEqual([]);
        expect(offListHooks).toEqual([
          { name: "rule-log-brand-new", lines: 1, inTable: false },
        ]);
      });
    });

    describe("표에 있는 훅이 막았다는 거절 줄이 있는 경우", () => {
      test("빼지 않고 여느 훅처럼 한 줄로 낸다", () => {
        const { rows, offListHooks } = build({
          denies: [deny({ rule: "auto-format", hook: "auto-format" })],
          hookLines: hookLines(1, "blocked", { hook: "auto-format" }),
        });

        expect(rowOf(rows, "auto-format")).toMatchObject({
          blocked: { value: 1 },
          ran: { value: 1 },
        });
        expect(offListHooks).toEqual([]);
      });
    });
  });

  describe("상태 가르기", () => {
    const again = (session: string) => [deny({ session }), deny({ session })];
    const cases: {
      when: string;
      input: Parameters<typeof build>[0];
      status: RuleRow["status"];
      reason: RuleRow["reason"];
    }[] = [
      {
        when: "두 세션에서 저마다 다시 막힌 경우",
        input: { denies: [...again("sess-0001"), ...again("sess-0002")] },
        status: "again-in-session",
        reason: { key: "again-in-session", n: 2 },
      },
      {
        when: "한 세션에서만 다시 막힌 경우",
        input: { denies: again("sess-0001") },
        status: "awaiting-judgment",
        reason: { key: "awaiting-judgment", n: 2 },
      },
      {
        when: "대상을 봤고 막은 적이 없는 경우",
        input: {
          hookLines: [...hookLines(4, "passed"), ...hookLines(2, "skipped")],
        },
        status: "never-hit",
        reason: { key: "never-hit", n: 4 },
      },
      {
        when: "건너뛴 줄만 있는 경우",
        input: { hookLines: hookLines(5, "skipped") },
        status: "nothing-to-see",
        reason: { key: "nothing-to-see", n: 5 },
      },
      {
        when: "못 본 줄만 있는 경우",
        input: { hookLines: hookLines(3, "unseen") },
        status: "watching",
        reason: { key: "watching-errors-only", n: 3 },
      },
      {
        when: "건너뛴 줄과 못 본 줄만 있는 경우",
        input: {
          hookLines: [...hookLines(1, "skipped"), ...hookLines(1, "unseen")],
        },
        status: "watching",
        reason: { key: "watching-other", n: null },
      },
      {
        when: "시험으로 막힌 줄만 있는 경우",
        input: {
          denies: [deny()],
          sessions: factsOf({ "sess-0001": { test: true } }),
        },
        status: "no-record",
        reason: { key: "no-record", n: null },
      },
    ];

    for (const { when, input, status, reason } of cases) {
      describe(when, () => {
        test(`${String(status)} 갈래로 낸다`, () => {
          const { rows } = build(input);

          expect(rowOf(rows, "sample-guard")).toMatchObject({ status, reason });
        });
      });
    }
  });
});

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
  })),
});

const buildRules = (input: Partial<Parameters<typeof buildRuleRows>[0]>) =>
  buildRuleRows({
    judgments: [],
    loads: [],
    repoRules: [repoRules("sample-repo", { "sample-rule": "must" })],
    sessions: TWO_SESSIONS,
    repoOf: ({ repo }) => repo,
    ...input,
  });

describe("글 규칙의 줄 만들기", () => {
  describe("규칙 파일에는 있고 기록이 없는 규칙인 경우", () => {
    test("수를 0이 아니라 기록 없음으로 낸다", () => {
      const { rows, totals, details } = buildRules({});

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
          noSession: 0,
          daily: [],
          test: { blocked: 0, judged: 0 },
        },
      ]);
      expect(totals).toEqual({ must: NO_RECORD, recommended: NO_RECORD });
      expect(details.get("sample-rule")).toEqual({
        judgments: NO_RECORD,
        rates: { byJudgment: NO_RECORD, byWork: NO_RECORD },
        byRepo: [
          { repo: "sample-repo", blocked: NO_RECORD, judgments: NO_RECORD },
        ],
        pairs: [],
      });
    });
  });

  describe("어김과 지킴과 해당 없음과 모름이 섞인 경우", () => {
    test("어김과 지킴만 분모에 넣고 나머지 둘은 따로 낸다", () => {
      const { details } = buildRules({
        judgments: [
          judgment({ call: "a", result: "어김" }),
          judgment({ call: "b", result: "지킴" }),
          judgment({ call: "c", result: "지킴" }),
          judgment({ call: "d", result: "해당없음" }),
          judgment({ call: "e", result: "모름" }),
        ],
      });
      const detail = details.get("sample-rule");

      expect(detail?.judgments).toEqual({
        violated: 1,
        kept: 2,
        notApplicable: 1,
        unknown: 1,
      });
      expect(detail?.rates.byJudgment).toEqual({ part: 1, whole: 3 });
    });
  });

  describe("한 번 부른 판정에서 같은 규칙의 어김이 두 자리에 난 경우", () => {
    test("판정 하나로 센다", () => {
      const { details } = buildRules({
        judgments: [
          judgment(),
          judgment(),
          judgment({ nth: 2, result: "지킴" }),
        ],
      });

      expect(details.get("sample-rule")?.judgments).toEqual({
        violated: 1,
        kept: 1,
        notApplicable: 0,
        unknown: 0,
      });
    });
  });

  describe("꼭 지킬 규칙과 권함과 규칙 파일에 없는 규칙의 판정이 있는 경우", () => {
    test("합계를 둘로 가르고 구분을 모르는 판정은 넣지 않는다", () => {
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
  });

  describe("두 레포에 같은 규칙 id가 있고 구분이 다르며 판정이 레포마다 있는 경우", () => {
    test("한 줄로 내고 안에서 레포마다 수를 가른다", () => {
      const { rows, totals, details } = buildRules({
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
      expect(details.get("sample-rule")?.byRepo).toEqual([
        {
          repo: "other-repo",
          blocked: NO_RECORD,
          judgments: { violated: 0, kept: 2, notApplicable: 0, unknown: 0 },
        },
        {
          repo: "sample-repo",
          blocked: NO_RECORD,
          judgments: { violated: 1, kept: 0, notApplicable: 0, unknown: 0 },
        },
      ]);
      expect(totals).toEqual({
        must: { violated: 0, kept: 2, notApplicable: 0, unknown: 0 },
        recommended: { violated: 1, kept: 0, notApplicable: 0, unknown: 0 },
      });
    });
  });

  describe("기록에 적힌 레포 이름과 세션의 작업 폴더가 가리키는 레포가 다른 경우", () => {
    test("작업 폴더가 가리키는 레포로 센다", () => {
      const { details } = buildRules({
        judgments: [judgment({ repo: "written-name" })],
        repoOf: ({ session }) =>
          session === "sess-0001" ? "sample-repo" : "other-repo",
      });

      expect(
        details.get("sample-rule")?.byRepo.map(({ repo }) => repo),
      ).toEqual(["sample-repo"]);
    });
  });

  describe("한 브랜치에서 판정이 둘, 다른 브랜치에서 하나인 경우", () => {
    test("일 기준으로는 두 건으로 세고 브랜치를 모르는 판정은 뺀다", () => {
      const { details } = buildRules({
        judgments: [
          judgment({ call: "a", branch: "feature/a" }),
          judgment({ call: "b", branch: "feature/a", result: "지킴" }),
          judgment({ call: "c", branch: "feature/b", result: "지킴" }),
          judgment({ call: "d", branch: "feature/c", result: "모름" }),
          judgment({ call: "e", branch: null }),
        ],
      });

      expect(details.get("sample-rule")?.rates).toEqual({
        byJudgment: { part: 2, whole: 4 },
        byWork: { part: 1, whole: 2 },
      });
    });
  });

  describe("한 번 부른 판정에서 규칙 여럿이 같이 어긋난 경우", () => {
    test("같이 어긴 규칙을 수가 큰 차례로 낸다", () => {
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

  describe("시험 세션의 판정과 세션을 가리지 못하는 판정이 섞인 경우", () => {
    test("시험은 따로 세고 가리지 못한 줄은 기본 수에 넣고 센다", () => {
      const { rows, undividedLines, details } = buildRules({
        judgments: [
          judgment({ call: "a", session: "sess-test" }),
          judgment({ call: "a", session: "sess-test" }),
          judgment({ call: "b", session: "sess-gone", result: "지킴" }),
        ],
        sessions: factsOf({ "sess-test": { test: true } }),
      });

      expect(rows[0]?.test).toEqual({ blocked: 0, judged: 2 });
      expect(details.get("sample-rule")?.judgments).toEqual({
        violated: 0,
        kept: 1,
        notApplicable: 0,
        unknown: 0,
      });
      expect(undividedLines).toBe(1);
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
      describe(when, () => {
        test(`${String(status)} 갈래로 낸다`, () => {
          const { rows } = buildRules(input);

          expect(rows[0]).toMatchObject({ status, reason });
        });
      });
    }
  });
});
