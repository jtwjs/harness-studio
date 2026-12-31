import { describe, expect, it } from "bun:test";
import { factsOf } from "../../fixtures/session-facts.ts";
import type { RuleRow } from "../contract.ts";
import type { HookLine, HookOutcome } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import { blockedByRepo, buildHookRows, createHookOf } from "./hook-rows.ts";

const NO_RECORD = { none: "no-record" } as const;
const AT = "2026-12-01T10:00:00+09:00";
const AT_MS = new Date(2026, 11, 1, 10).getTime();

let nextCall = 0;

const deny = (over: Partial<Deny> = {}): Deny => {
  nextCall += 1;

  return {
    t: AT,
    atMs: AT_MS,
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
    atMs: AT_MS,
    repo: "sample-repo",
    hook: "sample-guard",
    outcome,
    word: outcome,
    session: "sess-0001",
    test: false,
    call: null,
    branch: null,
    stage: null,
    stageBy: null,
    mainRepo: null,
    track: null,
    ...over,
  }));

const TWO_SESSIONS = factsOf({ "sess-0001": {}, "sess-0002": {} });

const EVERY_TIME = { fromMs: -Infinity, toMs: Infinity };

const build = (input: Partial<Parameters<typeof buildHookRows>[0]>) => {
  const { rows, ...rest } = buildHookRows({
    denies: [],
    hookLines: [],
    results: [],
    sessions: TWO_SESSIONS,
    firstBlockMs: AT_MS,
    projectOf: () => "sample-repo",
    scope: { project: null, range: EVERY_TIME },
    drifts: [],
    ...input,
  });

  return {
    ...rest,
    rows: rows.filter(({ kind }) => kind !== "hook-outside"),
    outside: rows.filter(({ kind }) => kind === "hook-outside"),
  };
};

const outsideResult = (call: string, session = "sess-0001") => ({
  session,
  call,
  atMs: AT_MS,
  blockedBy: { via: "outside" } as const,
});

const rowOf = (rows: RuleRow[], id: string) =>
  rows.find((row) => row.kind === "hook" && row.id === id);

describe("훅의 줄 만들기", () => {
  context(
    "한 훅이 대상을 열 번 보고 두 번 막았고 건너뛴 줄 다섯과 시험 줄 하나가 섞인 경우",
    () => {
      it("돈 횟수 10과 막은 횟수 2와 건너뛴 수 5를 낸다", () => {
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

        expect(rows).toMatchObject([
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
            judgments: null,
            violationRate: null,
            noSession: 0,
            test: { blocked: 0, judged: 0 },
          },
        ]);
      });
    },
  );

  context("훅 기록에 그 훅의 줄이 없는 경우", () => {
    it("돈 횟수와 비율을 0이 아니라 기록 없음으로 낸다", () => {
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

  context("막음의 기록이 하나도 없는 경우", () => {
    it("막은 횟수를 기록 없음으로 내고 한 번도 안 걸렸다고 하지 않는다", () => {
      const { rows } = build({
        hookLines: hookLines(3, "passed"),
        firstBlockMs: null,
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
    context(
      "한 줄은 훅 이름 키로, 다른 줄은 규칙 값으로 같은 훅을 가리키는 경우",
      () => {
        it("훅 한 줄에 막은 횟수 2를 내고 훅 모름 줄은 없다", () => {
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
      },
    );

    context("훅 이름 키가 없고 규칙 값에 훅 이름과 상세가 같이 든 경우", () => {
      it("빗금 앞의 이름으로 잇는다", () => {
        const { rows } = build({
          denies: [
            deny({ rule: "other-guard/pattern-a", hook: null }),
            deny({ rule: "other-guard/pattern-b", hook: null }),
          ],
        });

        expect(rowOf(rows, "other-guard")?.blocked).toEqual({ value: 2 });
      });
    });

    context("규칙 값이 훅 기록에만 나온 훅 이름인 경우", () => {
      it("그 훅에 잇는다", () => {
        const { rows } = build({
          denies: [deny({ rule: "sample-guard", hook: null })],
          hookLines: hookLines(1, "blocked"),
        });

        expect(rows).toHaveLength(1);
        expect(rowOf(rows, "sample-guard")?.blocked).toEqual({ value: 1 });
      });
    });

    context("어느 훅의 것인지 알 수 없는 거절 줄이 둘인 경우", () => {
      it("훅 모름 한 줄에 막은 횟수만 낸다", () => {
        const { rows } = build({
          denies: [
            deny({ rule: "pattern-id-a", hook: null }),
            deny({ rule: "pattern-id-b", hook: null }),
          ],
        });

        expect(rows).toMatchObject([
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
            judgments: null,
            violationRate: null,
            noSession: 0,
            test: { blocked: 0, judged: 0 },
          },
        ]);
      });
    });

    context("플러그인의 것이 아닌 훅이 막은 줄인 경우", () => {
      it("훅의 이름으로 세지 않고 하네스 밖의 훅에 센다", () => {
        const project = deny({ origin: "project", hook: "project-hook" });
        const { rows, outside } = build({ denies: [project] });

        expect(rows).toEqual([]);
        expect(outside).toMatchObject([{ blocked: { value: 1 } }]);
        expect(
          createHookOf({ denies: [project], hookLines: [] })(project),
        ).toBeNull();
      });
    });
  });

  describe("하네스 밖의 훅의 줄", () => {
    it("막은 횟수만 내고 돈 횟수는 기록 없음으로 낸다", () => {
      const { outside } = build({
        denies: [
          deny({ call: "a", origin: "project", rule: "own-guard" }),
          deny({ call: "gone", origin: "project", rule: "own-guard" }),
        ],
        results: [outsideResult("a"), outsideResult("b")],
      });

      expect(outside).toMatchObject([
        {
          kind: "hook-outside",
          id: "",
          strength: null,
          status: null,
          reason: null,
          blocked: { value: 3 },
          againInSession: NO_RECORD,
          sessions: NO_RECORD,
          ran: NO_RECORD,
          skipped: NO_RECORD,
          unseen: NO_RECORD,
          blockedRate: NO_RECORD,
          judgments: null,
          violationRate: null,
          noSession: 0,
          test: { blocked: 0, judged: 0 },
        },
      ]);
    });

    it("한 메시지에서 같이 막힌 것은 한 번으로 세고 시험은 따로 센다", () => {
      const { outside } = build({
        results: [
          outsideResult("a"),
          outsideResult("b"),
          outsideResult("c", "sess-test"),
        ],
        sessions: factsOf({
          "sess-0001": {
            messages: [
              ["a", "msg-1"],
              ["b", "msg-1"],
            ],
          },
          "sess-test": { test: true },
        }),
      });

      expect(outside).toMatchObject([
        { blocked: { value: 1 }, test: { blocked: 1 } },
      ]);
    });

    context("막힘이 없는 경우", () => {
      it("줄은 있고 막은 횟수는 0이다", () => {
        expect(build({}).outside).toMatchObject([{ blocked: { value: 0 } }]);
      });
    });

    it.each(["no-record", "counting"] as const)(
      "막힌 결과를 읽지 못한 까닭을 막은 횟수에 낸다: %s",
      (none) => {
        const { outside } = build({
          denies: [deny({ origin: "project" })],
          results: { none },
        });

        expect(outside).toMatchObject([{ blocked: { none } }]);
      },
    );
  });

  describe("막힘을 세기", () => {
    context(
      "한 세션에서 다른 메시지로 상세가 다르게 두 번, 다른 세션에서 한 번 막은 경우",
      () => {
        it("다시 막힌 횟수 1과 막힌 세션 수 2를 따로 낸다", () => {
          const { rows } = build({
            denies: [
              deny({ call: "a" }),
              deny({ call: "b", rule: "sample-guard/pattern-b" }),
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
      },
    );

    context(
      "한 메시지에서 셋이 같이 막히고 메시지를 모르는 줄이 둘 있는 경우",
      () => {
        it("같이 막힌 셋은 한 번으로, 모르는 줄은 줄마다 한 번으로 센다", () => {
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
      },
    );

    context("세션 칸이 없는 거절 줄이 있는 경우", () => {
      it("막은 횟수에는 넣고 세션으로 세는 수에는 넣지 않는다", () => {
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
    context("임시 폴더에서 시작한 세션의 거절 줄이 섞인 경우", () => {
      it("시험으로 따로 세고 기본 수에 넣지 않는다", () => {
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

    context(
      "세션 기록이 없어 시험인지 가리지 못하는 거절 줄이 있는 경우",
      () => {
        it("기본 수에 넣고 가리지 못한 줄로 센다", () => {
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
      },
    );
  });

  describe("목록에 넣지 않는 훅", () => {
    context(
      "기록만 남기는 훅과 호출을 보지 않는 훅과 호출을 막는 훅의 줄이 있는 경우",
      () => {
        it("막는 훅만 줄로 내고 나머지는 이름과 줄 수를 따로 낸다", () => {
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
      },
    );

    context("표에 없지만 기록만 남기는 훅의 이름 꼴인 경우", () => {
      it("표에 없는 이름이라는 표시를 붙여 따로 낸다", () => {
        const { rows, offListHooks } = build({
          hookLines: hookLines(1, "unseen", { hook: "rule-log-brand-new" }),
        });

        expect(rows).toEqual([]);
        expect(offListHooks).toEqual([
          { name: "rule-log-brand-new", lines: 1, inTable: false },
        ]);
      });
    });

    context("표에 있는 훅이 막았다는 거절 줄이 있는 경우", () => {
      it("빼지 않고 여느 훅처럼 한 줄로 낸다", () => {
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
      context(when, () => {
        it(`${String(status)} 갈래로 낸다`, () => {
          const { rows } = build(input);

          expect(rowOf(rows, "sample-guard")).toMatchObject({ status, reason });
        });
      });
    }
  });
});

describe("고른 기간과 프로젝트의 훅의 줄", () => {
  const dayMs = (day: number) => new Date(2026, 11, day, 10).getTime();
  const rangeOf = (from: number, to: number) => ({
    fromMs: new Date(2026, 11, from).getTime(),
    toMs: new Date(2026, 11, to).getTime(),
  });
  const PROJECTS = new Map([
    ["sess-shop", "shop"],
    ["sess-notes", "notes"],
  ]);
  const projectOf = (session: string | null) =>
    PROJECTS.get(session ?? "") ?? null;
  const sessions = factsOf({ "sess-shop": {}, "sess-notes": {} });
  const denyOn = (day: number, session: string | null, hook = "sample-guard") =>
    deny({ atMs: dayMs(day), session, hook, rule: hook });
  const ranOn = (day: number, session: string, hook = "sample-guard") =>
    hookLines(1, "passed", { atMs: dayMs(day), session, hook });
  const records = {
    denies: [
      denyOn(2, "sess-shop"),
      denyOn(5, "sess-notes"),
      denyOn(6, "sess-shop"),
      denyOn(6, "sess-shop"),
      denyOn(6, null),
      denyOn(2, "sess-notes", "notes-guard"),
    ],
    hookLines: [
      ...ranOn(2, "sess-shop"),
      ...ranOn(5, "sess-notes"),
      ...ranOn(6, "sess-shop"),
      ...ranOn(2, "sess-notes", "notes-guard"),
    ],
    sessions,
    projectOf,
    firstBlockMs: dayMs(2),
  };
  const iso = (day: number) => new Date(dayMs(day)).toISOString();

  context("모든 프로젝트의 4일부터 7일까지를 고른 경우", () => {
    const { rows, noProjectBlocks } = build({
      ...records,
      scope: { project: null, range: rangeOf(4, 8) },
      drifts: [
        {
          hook: "sample-guard",
          drifted: new Set(["b:a"]),
          seen: new Set(["b:a", "b:b"]),
        },
        { hook: "sample-guard", drifted: new Set(), seen: new Set(["b:a"]) },
      ],
    });

    it("프로젝트를 아는 기간 안의 막음만 세고, 막은 때와 프로젝트를 낸다", () => {
      expect(rowOf(rows, "sample-guard")).toMatchObject({
        blocked: { value: 3 },
        againInSession: { value: 1 },
        sessions: { value: 2 },
        ran: { value: 2 },
        blockedAt: [iso(5), iso(6), iso(6)],
        byProject: [
          { project: "shop", blocked: 2 },
          { project: "notes", blocked: 1 },
        ],
        blockedEver: { value: 4 },
      });
    });

    it("프로젝트를 모르는 막음은 따로 센다", () => {
      expect(noProjectBlocks).toBe(1);
    });

    it("어긋난 작업과 살핀 작업은 프로젝트마다의 수를 더한다", () => {
      expect(rowOf(rows, "sample-guard")).toMatchObject({
        group: "drifted",
        drifted: { part: 1, whole: 3 },
      });
    });

    it("기간에 막음이 없는 훅도 줄이 있고, 수는 0이다", () => {
      expect(rowOf(rows, "notes-guard")).toMatchObject({
        group: "no-block",
        drifted: { part: 0, whole: 0 },
        blocked: { value: 0 },
        ran: { value: 0 },
        blockedAt: [],
        byProject: [],
        blockedEver: { value: 1 },
      });
    });
  });

  context("프로젝트 하나를 고른 경우", () => {
    const { rows, noProjectBlocks } = build({
      ...records,
      scope: { project: "shop", range: EVERY_TIME },
    });

    it("그 프로젝트의 것만 세고, 거기서 돈 적이 없는 훅의 줄은 없다", () => {
      expect(rows.map(({ id }) => id)).toEqual(["sample-guard"]);
      expect(rows[0]).toMatchObject({
        group: "not-drifted",
        blocked: { value: 3 },
        ran: { value: 2 },
        byProject: [{ project: "shop", blocked: 3 }],
        blockedEver: { value: 3 },
      });
    });

    it("프로젝트를 모르는 막음을 알리지 않는다", () => {
      expect(noProjectBlocks).toBe(0);
    });
  });

  context("고른 기간이 모두 기록 앞인 경우", () => {
    it("0이 아니라 기록 없음이다", () => {
      const { rows } = build({
        ...records,
        scope: { project: null, range: rangeOf(0, 1) },
      });

      expect(rowOf(rows, "sample-guard")).toMatchObject({
        drifted: NO_RECORD,
        blocked: NO_RECORD,
        againInSession: NO_RECORD,
        sessions: NO_RECORD,
        ran: NO_RECORD,
        blockedRate: NO_RECORD,
        blockedAt: [],
        blockedEver: { value: 4 },
      });
    });
  });

  context("안내 글로 훅을 가른 막음이 섞인 경우", () => {
    it("막은 횟수에 넣고, 몇 번인지 따로 낸다", () => {
      const { rows } = build({
        denies: [denyOn(6, "sess-shop", "text-guard")],
        results: [
          {
            session: "sess-shop",
            call: "by-text",
            atMs: dayMs(6),
            blockedBy: { via: "text", hook: "text-guard" },
          },
        ],
        sessions,
        projectOf,
      });

      expect(rowOf(rows, "text-guard")).toMatchObject({
        blocked: { value: 2 },
        guessed: 1,
      });
    });
  });
});

describe("레포마다의 막은 수", () => {
  it("한 메시지에서 같이 막힌 것은 한 번으로 세고 시험은 빼고 레포 이름의 차례로 낸다", () => {
    const counts = blockedByRepo({
      denies: [
        deny({ call: "a" }),
        deny({ call: "b" }),
        deny({ session: "sess-0002" }),
        deny({ session: "sess-test" }),
      ],
      sessions: factsOf({
        "sess-0001": {
          messages: [
            ["a", "msg-1"],
            ["b", "msg-1"],
          ],
        },
        "sess-0002": {},
        "sess-test": { test: true },
      }),
      repoOf: ({ repo, session }) =>
        session === "sess-0002" ? "another-repo" : repo,
    });

    expect(counts).toEqual([
      { repo: "another-repo", blocked: { value: 1 }, judgments: null },
      { repo: "sample-repo", blocked: { value: 1 }, judgments: null },
    ]);
  });
});
