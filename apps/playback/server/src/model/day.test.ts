import { describe, expect, it } from "bun:test";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny, Judgment } from "../sources/rule-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import { context } from "../test/bdd.ts";
import { buildDay } from "./day.ts";

type Input = Parameters<typeof buildDay>[0];
type File = Input["files"][number];
type CallEvent = Extract<SessionEvent, { kind: "call" }>;
type ResultEvent = Extract<SessionEvent, { kind: "result" }>;

const DAY = "2026-12-01";
const DAY_MS = new Date(2026, 11, 1).getTime();
const NEXT_DAY_MS = new Date(2026, 11, 2).getTime();
/** 고른 날의 0시부터 센 분이다. */
const at = (minute: number) => DAY_MS + minute * 60_000;
const iso = (minute: number) => new Date(at(minute)).toISOString();

const call = (
  id: string,
  minute: number,
  over: Partial<Omit<CallEvent, "call" | "atMs">> = {},
): CallEvent => ({
  kind: "call",
  call: id,
  message: `msg-${id}`,
  tool: "Edit",
  atMs: at(minute),
  targetName: null,
  tried: [],
  branch: "feature/a",
  folder: "/work/sample-repo",
  ...over,
});
const result = (
  id: string,
  minute: number,
  over: Partial<Omit<ResultEvent, "call" | "atMs">> = {},
): SessionEvent => ({
  kind: "result",
  call: id,
  failed: false,
  userDecided: false,
  blockedBy: null,
  recorded: [],
  madePr: null,
  background: false,
  atMs: at(minute),
  ...over,
});
const typed = (minute: number): SessionEvent => ({
  kind: "user",
  atMs: at(minute),
  branch: "feature/a",
  folder: "/work/sample-repo",
});
const denied = (id: string, minute: number) => [
  call(id, minute),
  result(id, minute, { failed: true }),
];

const file = (
  events: SessionEvent[] | null,
  over: Partial<Omit<File, "events">> = {},
): File => ({
  session: "sess-1",
  agent: "sess-1",
  delegated: null,
  events,
  ...over,
});
const helper = (
  agent: string,
  by: string | null,
  events: SessionEvent[] | null,
) => file(events, { agent, delegated: { by } });

const deny = (id: string, over: Partial<Deny> = {}): Deny => ({
  t: iso(0),
  atMs: at(0),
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
  minute: number,
  over: Partial<HookLine> = {},
): HookLine => ({
  at: iso(minute),
  atMs: at(minute),
  repo: "sample-repo",
  hook: "sample-guard",
  outcome: "passed",
  word: "pass",
  session: "sess-1",
  test: false,
  call: id,
  branch: "feature/a",
  stage: null,
  stageBy: null,
  mainRepo: "sample-repo",
  track: null,
  ...over,
});

const build = (files: File[], over: Partial<Input> = {}) =>
  buildDay({
    project: "sample-repo",
    day: DAY,
    files,
    denies: [],
    hookLines: [],
    gateLines: [],
    titles: new Map(),
    baseBranches: ["main"],
    judgments: [],
    now: new Date(2026, 11, 20),
    ...over,
  });

const callsOf = (files: File[]) => build(files).actions.map(({ call }) => call);
const blocksOf = (files: File[], over: Partial<Input>) =>
  build(files, over).actions.flatMap(({ call, blocks }) =>
    blocks.map(({ hook, again }) => [call, hook, again]),
  );

describe("고른 하루", () => {
  context("같은 게이트에 잇달아 막힌 작업인 경우", () => {
    it("막힌 확인을 부른 행동과 같이 싣고, 어긋난 작업으로 보지 않는다", () => {
      const gateAt = (minute: number) => ({
        name: "tests-pass",
        outcome: "blocked" as const,
        reason: "failed",
        startedMs: at(minute),
        session: "sess-1",
      });
      const day = build(
        [
          file([
            call("first", 1, { tool: "Bash" }),
            result("first", 3),
            call("second", 4, { tool: "Bash" }),
            result("second", 6),
          ]),
        ],
        { gateLines: [gateAt(2), gateAt(5)] },
      );

      expect(day.checks.map(({ outcome, call: by }) => [outcome, by])).toEqual([
        ["blocked", "first"],
        ["blocked", "second"],
      ]);
      expect(day.works.map(({ drifted }) => drifted)).toEqual([false]);
      expect(day.actions.flatMap(({ blocks }) => blocks)).toEqual([]);
    });
  });

  context("본 에이전트와 맡긴 에이전트가 같이 일한 경우", () => {
    const day = build(
      [
        file([
          call("a", 1, { tool: "Read", targetName: "a.ts" }),
          result("a", 2),
          call("ask", 3, { tool: "Agent" }),
          result("ask", 9),
          call("late", 10),
        ]),
        helper("helper-1", "ask", [
          call("h-1", 4),
          result("h-1", 5, { failed: true }),
        ]),
      ],
      {
        denies: [deny("h-1")],
        hookLines: [
          hookLine("a", 1, {
            track: "sample",
            stage: "구현",
            stageBy: "script",
          }),
        ],
        titles: new Map([["sample", "만든 이름"]]),
      },
    );

    it("모든 행동을 부른 때의 차례로, 화면이 쓸 값과 같이 낸다", () => {
      const common = {
        work: "t:sample",
        failed: false,
        waitedForUser: false,
        targetName: null,
        stage: "implement" as const,
        blocks: [],
        nextCall: null,
        made: [],
      };

      expect(day.actions).toEqual([
        {
          ...common,
          call: "a",
          agent: "sess-1",
          delegated: null,
          message: "msg-a",
          startedAt: iso(1),
          endedAt: iso(2),
          tool: "Read",
          targetName: "a.ts",
          stageSource: "record",
        },
        {
          ...common,
          call: "ask",
          agent: "sess-1",
          delegated: null,
          message: "msg-ask",
          startedAt: iso(3),
          endedAt: iso(9),
          tool: "Agent",
          stageSource: "carried",
        },
        {
          ...common,
          call: "h-1",
          agent: "helper-1",
          delegated: { by: "ask" },
          message: "msg-h-1",
          startedAt: iso(4),
          endedAt: iso(5),
          failed: true,
          tool: "Edit",
          stageSource: "delegated",
          blocks: [{ hook: "sample-guard", again: false }],
        },
        {
          ...common,
          call: "late",
          agent: "sess-1",
          delegated: null,
          message: "msg-late",
          startedAt: iso(10),
          endedAt: null,
          tool: "Edit",
          stageSource: "carried",
        },
      ]);
    });

    it("작업의 이름과 그날의 값을 낸다", () => {
      expect({ ...day, actions: [] }).toEqual({
        actions: [],
        project: "sample-repo",
        day: DAY,
        hasStageRecord: true,
        works: [
          {
            key: "t:sample",
            name: "만든 이름",
            nameFrom: "title",
            kind: "work",
            continuesBefore: false,
            continuesAfter: false,
            drifted: false,
            unreadAgentFiles: 0,
            running: false,
          },
        ],
        instructions: [],
        unreadAgentFiles: 0,
        violations: [],
        checks: [],
      });
    });
  });

  context("커밋과 PR을 만들려 한 행동의 결과가 저마다 다른 경우", () => {
    it("실패하지 않고 끝난 것만 만든 것으로 내고 명령과 결과를 합친다", () => {
      const day = build([
        file([
          call("done", 1, { tried: ["commit"] }),
          result("done", 2),
          call("failed", 3, { tried: ["commit"] }),
          result("failed", 4, { failed: true }),
          call("both", 5, { tried: ["commit", "pr"] }),
          result("both", 6, { recorded: ["pr"] }),
          call("only-result", 7),
          result("only-result", 8, { recorded: ["merge"] }),
          call("open", 9, { tried: ["pr"] }),
        ]),
      ]);

      expect(
        day.actions.map(({ call, made }) => [call, [...made].sort()]),
      ).toEqual([
        ["done", ["commit"]],
        ["failed", []],
        ["both", ["commit", "pr"]],
        ["only-result", ["merge"]],
        ["open", []],
      ]);
    });
  });

  context(
    "이어 연 세션의 파일에 앞 세션의 줄이 때까지 그대로 복사된 경우",
    () => {
      const main = { branch: "main" };
      const first = file([typed(0), call("a", 1, main)]);
      const resumed = file([typed(0), call("a", 1, main), call("b", 6, main)], {
        session: "sess-2",
        agent: "sess-2",
      });

      it("더 늦게까지 이어진 파일의 것 하나만 세고, 지시도 한 번만 낸다", () => {
        for (const files of [
          [first, resumed],
          [resumed, first],
        ]) {
          const day = build(files);

          expect(
            day.actions.map(({ call, agent, work }) => [call, agent, work]),
          ).toEqual([
            ["a", "sess-2", "s:sess-2"],
            ["b", "sess-2", "s:sess-2"],
          ]);
          expect(day.works).toHaveLength(1);
          expect(day.instructions).toEqual([{ work: "s:sess-2", at: iso(0) }]);
        }
      });
    },
  );

  context("맡긴 에이전트의 파일에 본 에이전트의 행동이 복사된 경우", () => {
    it("맡긴 에이전트가 더 늦게까지 일했어도 본 에이전트의 것으로 센다", () => {
      const { actions } = build([
        helper("helper-1", "ask", [call("a", 1), call("h", 9)]),
        file([call("a", 1), call("ask", 2, { tool: "Agent" })]),
      ]);

      expect(actions.map(({ call, agent }) => [call, agent])).toEqual([
        ["a", "sess-1"],
        ["ask", "sess-1"],
        ["h", "helper-1"],
      ]);
    });
  });

  context("자정을 넘겨 일한 경우", () => {
    const lastMinute = (NEXT_DAY_MS - DAY_MS) / 60_000;
    const files = [
      file([
        call("before", -1),
        call("first", 0),
        call("last", lastMinute - 1),
        call("after", lastMinute),
      ]),
    ];

    it("그날 부른 행동만 내고, 앞뒤로 이어진다고 알린다", () => {
      expect(callsOf(files)).toEqual(["first", "last"]);
      expect(build(files).works).toMatchObject([
        { continuesBefore: true, continuesAfter: true },
      ]);
    });

    it("단계는 앞날의 행동에서 잇고, 단계 기록이 있는지는 그날의 줄로만 본다", () => {
      const day = build(files, {
        hookLines: [hookLine("before", -1, { stage: "리뷰" })],
      });

      expect(day.actions[0]).toMatchObject({
        stage: "review",
        stageSource: "carried",
      });
      expect(day.hasStageRecord).toBe(false);
    });
  });

  context("단계가 「모름」이라고 적힌 줄만 있는 날인 경우", () => {
    it("단계 기록이 있는 날로 본다", () => {
      const day = build([file([call("a", 1)])], {
        hookLines: [hookLine("a", 1, { stage: "모름" })],
      });

      expect(day.hasStageRecord).toBe(true);
    });

    it("이 프로젝트의 행동이 아닌 줄이면 없는 날로 본다", () => {
      const day = build([file([call("a", 1)])], {
        hookLines: [hookLine("elsewhere", 1, { stage: "구현" })],
      });

      expect(day.hasStageRecord).toBe(false);
    });
  });

  context("사용자를 기다린 행동인 경우", () => {
    it("사용자가 정한 행동과 묻는 도구의 행동을 표시한다", () => {
      const { actions } = build([
        file([
          call("allowed", 1),
          result("allowed", 2, { userDecided: true }),
          call("question", 3, { tool: "AskUserQuestion" }),
          result("question", 4),
          call("asking", 5, { tool: "AskUserQuestion" }),
          call("plain", 6),
        ]),
      ]);

      expect(
        actions.map(({ call, waitedForUser }) => [call, waitedForUser]),
      ).toEqual([
        ["allowed", true],
        ["question", true],
        ["asking", true],
        ["plain", false],
      ]);
    });
  });

  context("사용자의 지시가 있는 경우", () => {
    it("그 뒤 처음 한 행동의 작업에 붙이고, 뒤가 없으면 앞의 작업에 붙인다", () => {
      const { instructions } = build([
        file([
          typed(-5),
          typed(1),
          call("a", 2),
          typed(3),
          call("b", 4, { branch: "feature/b" }),
          typed(5),
        ]),
        helper("helper-1", "a", [typed(2), call("h", 3)]),
      ]);

      expect(instructions).toEqual([
        { work: "b:feature/a", at: iso(1) },
        { work: "b:feature/b", at: iso(3) },
        { work: "b:feature/b", at: iso(5) },
      ]);
    });
  });
});

describe("훅에 막힌 행동", () => {
  const one = [file([...denied("a", 1), call("b", 2)])];

  context("훅 기록에만 막음이 있는 훅이 있는 경우", () => {
    it("거절 줄이 댄 다른 훅이 있어도 없어도 그 훅의 막음을 센다", () => {
      const line = hookLine("a", 1, {
        hook: "other-guard",
        outcome: "blocked",
      });

      expect(blocksOf(one, { denies: [deny("a")], hookLines: [line] })).toEqual(
        [
          ["a", "sample-guard", false],
          ["a", "other-guard", false],
        ],
      );
      expect(blocksOf(one, { hookLines: [line] })).toEqual([
        ["a", "other-guard", false],
      ]);
    });
  });

  context("프로젝트가 만든 훅이 막은 경우", () => {
    it("막음으로 넣지 않는다", () => {
      expect(
        blocksOf(one, { denies: [deny("a", { origin: "project" })] }),
      ).toEqual([]);
    });
  });

  context("막음이 세션 기록의 막힌 결과에만 있는 경우", () => {
    const blockedBy = {
      via: "file",
      hook: "sample-guard",
      from: "harness",
    } as const;
    const onlyResults = (by: ResultEvent["blockedBy"]) => [
      file(
        ["a", "b"].flatMap((id, index) => [
          call(id, index + 1),
          result(id, index + 1, { failed: true, blockedBy: by }),
        ]),
      ),
    ];

    it("거절 줄이 있는 막힘처럼 훅과 또 막힘을 낸다", () => {
      expect(blocksOf(onlyResults(blockedBy), {})).toEqual([
        ["a", "sample-guard", false],
        ["b", "sample-guard", true],
      ]);
    });

    it("훅도 규칙 값도 모르는 막힘끼리는 또 막힘으로 보지 않는다", () => {
      expect(blocksOf(onlyResults({ via: "unknown" }), {})).toEqual([
        ["a", "", false],
        ["b", "", false],
      ]);
    });

    it("하네스 밖의 훅의 막힘은 넣지 않는다", () => {
      expect(blocksOf(onlyResults({ via: "outside" }), {})).toEqual([]);
    });
  });

  context("한 행동을 훅 둘이 막고 한 훅이 두 번 적힌 경우", () => {
    it("훅마다 하나씩 낸다", () => {
      expect(
        blocksOf(one, {
          denies: [
            deny("a"),
            deny("a", { rule: "sample-guard/pattern-b" }),
            deny("a", { hook: "other-guard", rule: "other-guard" }),
          ],
        }),
      ).toEqual([
        ["a", "sample-guard", false],
        ["a", "other-guard", false],
      ]);
    });
  });

  context(
    "같은 메시지에서 둘이 막히고, 다른 에이전트도 막힌 뒤, 새 메시지의 첫 행동이 또 막힌 경우",
    () => {
      const day = build(
        [
          file([
            call("a", 1, { message: "together" }),
            call("a-2", 1, { message: "together" }),
            result("a", 2, { failed: true }),
            result("a-2", 2, { failed: true }),
            ...denied("b", 4),
            call("c", 5),
            result("c", 6),
          ]),
          helper("helper-1", "a", denied("h", 3)),
        ],
        { denies: ["a", "a-2", "h", "b"].map((id) => deny(id)) },
      );

      it("또 막힘은 하나다", () => {
        expect(
          day.actions.flatMap(({ call, blocks }) =>
            blocks.some(({ again }) => again) ? [call] : [],
          ),
        ).toEqual(["b"]);
        expect(day.works.map(({ drifted }) => drifted)).toEqual([true]);
      });

      it("막힌 행동마다 같은 에이전트가 새 메시지에서 처음 부른 행동을 가리킨다", () => {
        expect(
          day.actions.map(({ call, nextCall }) => [call, nextCall]),
        ).toEqual([
          ["a", "b"],
          ["a-2", "b"],
          ["h", null],
          ["b", "c"],
          ["c", null],
        ]);
      });
    },
  );

  context("막힌 뒤 사용자가 지시하고 그다음 행동이 막힌 경우", () => {
    it("규칙 화면의 장면처럼 다음 행동을 비우고 또 막힘으로 보지 않는다", () => {
      const { actions } = build(
        [file([...denied("a", 1), typed(2), ...denied("b", 3)])],
        { denies: [deny("a"), deny("b")] },
      );

      expect(
        actions.map(({ call, nextCall, blocks }) => [call, nextCall, blocks]),
      ).toEqual([
        ["a", null, [{ hook: "sample-guard", again: false }]],
        ["b", null, [{ hook: "sample-guard", again: false }]],
      ]);
    });
  });

  context("다음 행동이 다른 훅에 막혔거나, 한 번 통과한 뒤에 막힌 경우", () => {
    it("또 막힘이 아니고 작업이 어긋나지 않았다", () => {
      const files = [
        file([
          ...denied("a", 1),
          ...denied("b", 2),
          call("c", 3),
          ...denied("d", 4),
        ]),
      ];
      const denies = [
        deny("a"),
        deny("b", { hook: "other-guard", rule: "other-guard" }),
        deny("d"),
      ];

      expect(blocksOf(files, { denies }).map(([, , again]) => again)).toEqual([
        false,
        false,
        false,
      ]);
      expect(build(files, { denies }).works[0]?.drifted).toBe(false);
    });
  });

  context("전날 막히고 고른 날의 첫 행동이 또 막힌 경우", () => {
    it("또 막힘으로 본다", () => {
      expect(
        blocksOf([file([...denied("a", -1), ...denied("b", 1)])], {
          denies: [deny("a"), deny("b")],
        }),
      ).toEqual([["b", "sample-guard", true]]);
    });
  });
});

describe("도는 작업", () => {
  const runningOf = (files: File[], minute: number) =>
    build(files, { now: new Date(at(minute)) }).works.map(
      ({ key, running }) => [key, running],
    );
  const work = (id: string, minute: number, branch: string) => [
    call(id, minute, { branch }),
    result(id, minute + 1),
  ];

  context("두 작업 가운데 하나만 마지막 행동 뒤 10분이 안 지난 경우", () => {
    it("그 작업만 돈다", () => {
      const files = [
        file([...work("a", 1, "feature/a"), ...work("b", 20, "feature/b")]),
      ];

      expect(runningOf(files, 25)).toEqual([
        ["b:feature/a", false],
        ["b:feature/b", true],
      ]);
      expect(runningOf(files, 40)).toEqual([
        ["b:feature/a", false],
        ["b:feature/b", false],
      ]);
    });
  });

  context("부른 지 오래됐지만 결과가 방금 온 경우", () => {
    it("돈다", () => {
      const files = [file([call("a", 1), result("a", 30)])];

      expect(runningOf(files, 35)).toEqual([["b:feature/a", true]]);
    });
  });

  context("고른 날 뒤에도 이어서 일하고 있는 경우", () => {
    it("돈다", () => {
      const files = [file([call("a", 1), call("next", 2 * 24 * 60)])];

      expect(runningOf(files, 2 * 24 * 60 + 5)).toEqual([
        ["b:feature/a", true],
      ]);
    });
  });

  context("방금까지 일했지만 머지한 행동이 있는 경우", () => {
    it("돌지 않는다", () => {
      const files = [
        file([
          call("merge", 1, { tool: "Bash", tried: ["merge"] }),
          result("merge", 2),
          call("after", 3),
        ]),
      ];

      expect(runningOf(files, 5)).toEqual([["b:feature/a", false]]);
    });
  });
});

describe("규칙 위반", () => {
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
  const violationsOf = (judgments: Judgment[], files: File[], over = {}) =>
    build(files, { judgments, ...over }).violations.map(
      ({ work, stage, at: time, rule }) => [work, stage, time, rule],
    );
  const files = [file([call("a", 1), call("b", 2, { branch: "feature/b" })])];

  context(
    "그날의 어김 둘과, 어김이 아닌 판정과 다른 날의 어김이 섞인 경우",
    () => {
      const judgments = [
        judged(9, { rule: "later-rule", stage: "계획" }),
        judged(5),
        judged(6, { result: "지킴" }),
        judged(6, { result: "해당없음" }),
        judged(6, { result: "모름" }),
        judged(-5),
        judged(24 * 60),
      ];

      it("그날의 어김만 때의 차례로, 브랜치의 작업에 붙여 낸다", () => {
        expect(violationsOf(judgments, files)).toEqual([
          ["b:feature/a", "implement", iso(5), "sample-rule"],
          ["b:feature/a", "plan", iso(9), "later-rule"],
        ]);
      });

      it("그 작업만 어긋났다고 하고, 훅 막음에는 더하지 않는다", () => {
        const { works, actions } = build(files, { judgments });

        expect(works.map(({ key, drifted }) => [key, drifted])).toEqual([
          ["b:feature/a", true],
          ["b:feature/b", false],
        ]);
        expect(actions.flatMap(({ blocks }) => blocks)).toEqual([]);
      });
    },
  );

  context("한 번 부른 판정에서 같은 규칙의 어김이 두 자리에 난 경우", () => {
    it("하나로 내고, 뒤의 판정에서 지켰어도 남긴다", () => {
      const twice = [
        judged(5, { call: "same" }),
        judged(5, { call: "same" }),
        judged(8, { result: "지킴" }),
      ];

      expect(violationsOf(twice, files)).toHaveLength(1);
    });
  });

  context(
    "트랙을 아는 브랜치와 그 브랜치에서 갈라진 브랜치의 판정인 경우",
    () => {
      it("트랙의 작업에 붙인다", () => {
        const over = {
          hookLines: [hookLine("a", 1, { track: "sample-track" })],
        };

        expect(
          violationsOf(
            [judged(5), judged(6, { branch: "feature/a--part" })],
            files,
            over,
          ).map(([work]) => work),
        ).toEqual(["t:sample-track", "t:sample-track"]);
      });
    },
  );

  context("브랜치가 없거나 기준 브랜치인 경우", () => {
    it("그 세션이 판정 앞에 마지막으로 한 행동의 작업에 붙인다", () => {
      const judgments = [
        judged(1.5, { branch: null }),
        judged(5, { branch: "main" }),
        judged(6, { branch: null, session: null }),
        judged(0.5, { branch: null }),
      ];

      expect(violationsOf(judgments, files).map(([work]) => work)).toEqual([
        null,
        "b:feature/a",
        "b:feature/b",
        null,
      ]);
    });
  });

  context("이름이 비슷할 뿐인 브랜치이거나, 작업이 그날에 없는 경우", () => {
    it("작업을 비워 낸다", () => {
      const other = [
        file([
          call("old", -30, { branch: "feature/old" }),
          call("a", 1),
          call("b", 2, { branch: "feature/b" }),
        ]),
      ];

      expect(
        violationsOf(
          [
            judged(5, { branch: "feature/a2" }),
            judged(6, { branch: "feature/old" }),
          ],
          other,
        ).map(([work]) => work),
      ).toEqual([null, null]);
    });
  });
});

describe("읽지 못한 에이전트 기록", () => {
  context("맡긴 에이전트 둘 가운데 하나를 읽지 못한 경우", () => {
    it("읽은 행동은 내고, 못 읽은 수를 그날과 맡긴 작업에 적는다", () => {
      const day = build([
        file([
          call("a", 1, { branch: "feature/other" }),
          call("ask", 2, { tool: "Agent" }),
        ]),
        helper("helper-1", "ask", [call("h", 3)]),
        helper("helper-2", "ask", null),
      ]);

      expect(day.actions).toHaveLength(3);
      expect(day.unreadAgentFiles).toBe(1);
      expect(
        day.works.map(({ key, unreadAgentFiles }) => [key, unreadAgentFiles]),
      ).toEqual([
        ["b:feature/other", 0],
        ["b:feature/a", 1],
      ]);
    });
  });

  context("맡긴 행동을 모르거나, 그날 일하지 않은 세션의 것인 경우", () => {
    it("그날 일한 세션의 것만 그 세션의 첫 작업에 적는다", () => {
      const day = build([
        file([call("a", 1), call("b", 2, { branch: "feature/b" })]),
        helper("helper-1", null, null),
        file([call("old", -9)], { session: "sess-2", agent: "sess-2" }),
        file(null, {
          session: "sess-2",
          agent: "helper-2",
          delegated: { by: "old" },
        }),
      ]);

      expect(day.unreadAgentFiles).toBe(1);
      expect(day.works.map(({ unreadAgentFiles }) => unreadAgentFiles)).toEqual(
        [1, 0],
      );
    });
  });
});
