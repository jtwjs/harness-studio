import { describe, expect, it } from "bun:test";
import type { NextKey, Scene } from "../contract.ts";
import type { Deny } from "../sources/rule-log.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { SessionEvent } from "../sources/session-log.ts";
import { context } from "../test/bdd.ts";
import { type BlockedResult, gatherBlocks } from "./blocks.ts";
import { createCallReader, gatherCalls } from "./range-records.ts";
import type { SessionFacts } from "./rows.ts";
import { buildScenes, countNexts, patternCounts } from "./scenes.ts";

const NOW = new Date("2026-12-01T12:00:00+09:00");
const minutesAgo = (minutes: number) => NOW.getTime() - minutes * 60_000;

const deny = (over: Partial<Deny> = {}): Deny => ({
  t: "2026-12-01T10:00:00+09:00",
  atMs: Date.parse("2026-12-01T10:00:00+09:00"),
  repo: "sample-repo",
  session: "sess-0001",
  rule: "sample-guard/pattern-a",
  tool: "Bash",
  call: "blocked",
  branch: "feature/sample",
  dir: "sample-repo",
  hook: "sample-guard",
  origin: null,
  harness: "0.0.0",
  ...over,
});

/** 규칙 값이 훅의 이름뿐인 거절 줄은 훅 기록에 그 이름이 있어야 잇는다. */
const RAN: HookLine = {
  at: "2026-12-01T09:00:00",
  atMs: minutesAgo(180),
  repo: "sample-repo",
  hook: "sample-guard",
  outcome: "passed",
  word: "pass",
  session: null,
  test: false,
  call: null,
  branch: null,
  stage: null,
  stageBy: null,
  mainRepo: null,
  track: null,
};

const call = (
  id: string,
  message: string,
  used: { tool: string; targetName: string | null } = {
    tool: "Bash",
    targetName: null,
  },
): SessionEvent => ({
  kind: "call",
  call: id,
  message,
  atMs: 0,
  branch: "feature/sample",
  folder: "/work/sample-repo",
  tried: [],
  ...used,
});
const result = (id: string, failed = false): SessionEvent => ({
  kind: "result",
  call: id,
  failed,
  userDecided: false,
  blockedBy: null,
  atMs: 0,
  recorded: [],
  madePr: null,
  background: false,
});
const typed: SessionEvent = {
  kind: "user",
  atMs: 0,
  branch: "feature/sample",
  folder: "/work/sample-repo",
};

/** 마지막 행동의 때로 아직 도는 중인지를 정한다. */
const session = (events: SessionEvent[], lastMinutesAgo = 60) =>
  events.map((event) => ({ ...event, atMs: minutesAgo(lastMinutesAgo) }));

type Input = {
  denies?: Deny[];
  /** 고른 줄이나 기간에 들지 않은 거절 줄이다. */
  others?: Deny[];
  results?: BlockedResult[];
  events?: SessionEvent[] | null;
  /** 같은 세션의 다른 파일이다. */
  otherFiles?: SessionEvent[][];
};

const prepare = ({
  denies = [deny()],
  others = [],
  results = [],
  events = null,
  otherFiles = [],
}: Input) => {
  const files = [...otherFiles, ...(events ? [events] : [])];
  const facts: SessionFacts = new Map(
    events
      ? [
          [
            "sess-0001",
            {
              test: false,
              messageOf: new Map(
                files
                  .flat()
                  .flatMap((event) =>
                    event.kind === "call"
                      ? [[event.call, event.message] as const]
                      : [],
                  ),
              ),
            },
          ],
        ]
      : [],
  );
  const blocks = gatherBlocks({
    denies: [...denies, ...others],
    hookLines: [RAN],
    results,
  });
  const { calls } = gatherCalls(
    files.map((own, index) => ({
      session: "sess-0001",
      agent: `agent-${index}`,
      delegated: null,
      events: own,
    })),
    [],
  );

  return {
    counted: blocks.filter((block) => !others.includes(block.deny as Deny)),
    blocks,
    facts,
    callOf: createCallReader(
      [
        {
          project: "sample-shop",
          read: {
            calls,
            actions: [{ call: "blocked", work: "b:feature/sample" }],
            works: [
              {
                key: "b:feature/sample",
                name: "목록에 거르기 더하기",
                track: "sample-track",
              },
            ],
          },
        },
      ],
      NOW,
    ),
  };
};
const build = (input: Input) => buildScenes(prepare(input));

const BLOCKED = [call("blocked", "msg-1"), result("blocked", true)];

describe("막힌 장면 만들기", () => {
  context("혼자 낸 호출이 막히고 다음 호출이 성공한 경우", () => {
    it("장면의 칸을 모두 채워 낸다", () => {
      const scenes = build({
        events: session([...BLOCKED, call("next", "msg-2"), result("next")]),
      });

      expect(scenes).toEqual([
        {
          call: "blocked",
          at: "2026-12-01T10:00:00+09:00",
          repo: "sample-repo",
          branch: "feature/sample",
          session: "sess-0001",
          project: "sample-shop",
          work: {
            key: "b:feature/sample",
            name: "목록에 거르기 더하기",
            track: "sample-track",
          },
          tool: "Bash",
          targetName: null,
          guessed: false,
          ruleValue: "sample-guard/pattern-a",
          pattern: "pattern-a",
          together: 1,
          alongside: 0,
          nth: 1,
          next: "success",
          nextPattern: null,
          after: "unknown",
        },
      ]);
    });
  });

  context("파일을 고치다 막힌 경우", () => {
    it("파일의 끝 이름을 낸다", () => {
      const [scene] = build({
        denies: [deny({ tool: "Edit" })],
        events: session([
          call("blocked", "msg-1", { tool: "Edit", targetName: "cart.ts" }),
        ]),
      });

      expect(scene).toMatchObject({ tool: "Edit", targetName: "cart.ts" });
    });
  });

  context("거절 줄이 없고 막힌 결과만 있는 경우", () => {
    const outside = (id: string): BlockedResult => ({
      session: "sess-0001",
      call: id,
      atMs: Date.parse("2026-12-01T10:00:00+09:00"),
      blockedBy: { via: "outside" },
    });

    it("도구와 브랜치를 행동에서 읽고 막은 패턴을 비운다", () => {
      const scenes = build({
        denies: [],
        results: [outside("blocked")],
        events: session([...BLOCKED, call("next", "msg-2"), result("next")]),
      });

      expect(scenes).toMatchObject([
        {
          call: "blocked",
          at: "2026-12-01T01:00:00.000Z",
          branch: "feature/sample",
          session: "sess-0001",
          tool: "Bash",
          ruleValue: "",
          pattern: "",
          next: "success",
        },
      ]);
    });

    context("다음 행동도 하네스 밖의 훅에 막힌 경우", () => {
      it("또 막힘으로 낸다", () => {
        const scenes = build({
          denies: [],
          results: [outside("blocked"), outside("next")],
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            result("next", true),
          ]),
        });

        expect(
          Object.fromEntries(scenes.map((scene) => [scene.call, scene.next])),
        ).toEqual({ blocked: "blocked-again", next: "none" });
      });
    });
  });

  context("안내 글로 훅을 가른 막힘인 경우", () => {
    it("추정이라고 표시한다", () => {
      const [scene] = build({
        denies: [],
        results: [
          {
            session: "sess-0001",
            call: "blocked",
            atMs: 0,
            blockedBy: { via: "text", hook: "sample-guard" },
          },
        ],
        events: session(BLOCKED),
      });

      expect(scene?.guessed).toBe(true);
    });
  });

  context(
    "훅 둘이 같이 막았고 다음 행동은 그 가운데 하나에만 막힌 경우",
    () => {
      it("그 훅은 또 막힘, 다른 훅은 다른 장치에 막힘이다", () => {
        const scenes = build({
          denies: [deny(), deny({ hook: "other-guard", rule: "other-guard" })],
          others: [deny({ call: "next" })],
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            result("next", true),
          ]),
        });

        expect(
          Object.fromEntries(
            scenes.map(({ ruleValue, next }) => [ruleValue, next]),
          ),
        ).toEqual({
          "sample-guard/pattern-a": "blocked-again",
          "other-guard": "blocked-other",
        });
      });
    },
  );

  context("한 세션의 파일이 여럿인 경우", () => {
    it("다음 행동과 같이 낸 호출을 막힌 호출이 든 파일에서만 찾는다", () => {
      const [scene] = build({
        otherFiles: [
          session([
            call("parent", "msg-1"),
            result("parent"),
            call("parent-next", "msg-9"),
            result("parent-next"),
          ]),
        ],
        events: session([
          ...BLOCKED,
          call("next", "msg-2"),
          result("next", true),
        ]),
      });

      expect(scene).toMatchObject({ next: "failure", alongside: 0 });
    });

    context("막힌 호출이 든 파일은 끝났고 다른 파일만 돌고 있는 경우", () => {
      it("도는 중으로 내지 않는다", () => {
        const [scene] = build({
          otherFiles: [session([call("parent", "msg-9")], 1)],
          events: session(BLOCKED, 60),
        });

        expect(scene?.next).toBe("none");
      });
    });
  });

  describe("그 세션의 몇 번째 차단인지", () => {
    const at = (time: string, over: Partial<Deny>) =>
      deny({
        t: `2026-12-01T${time}:00+09:00`,
        atMs: Date.parse(`2026-12-01T${time}:00+09:00`),
        ...over,
      });
    const nthByCall = (scenes: Scene[]) =>
      scenes.map(({ call: id, nth }) => [id, nth]);

    context(
      "한 훅이 세 번 막았고 둘째는 한 메시지의 호출 둘이 같이 막힌 경우",
      () => {
        it("같이 막힌 장면에는 같은 번째를, 세션 번호가 없는 장면에는 없음을 낸다", () => {
          const scenes = build({
            denies: [
              at("10:20", { call: "third" }),
              at("10:10", { call: "second-a" }),
              at("10:00", { call: "first" }),
              at("10:10", { call: "second-b", rule: "sample-guard/pattern-b" }),
              at("10:05", { call: "no-session", session: null }),
            ],
            events: session([
              call("first", "msg-1"),
              call("second-a", "msg-2"),
              call("second-b", "msg-2"),
              call("third", "msg-3"),
            ]),
          });

          expect(nthByCall(scenes)).toEqual([
            ["third", 3],
            ["second-a", 2],
            ["second-b", 2],
            ["no-session", null],
            ["first", 1],
          ]);
        });
      },
    );

    context("같은 훅의 앞선 막힘이 고른 기간 밖인 경우", () => {
      it("그것까지 센 번째를 낸다", () => {
        const scenes = build({
          denies: [at("10:20", { call: "second" })],
          others: [at("10:00", { call: "first" })],
          events: session([call("first", "msg-1"), call("second", "msg-2")]),
        });

        expect(nthByCall(scenes)).toEqual([["second", 2]]);
      });
    });

    context("두 세션에서 막힌 경우", () => {
      it("세션마다 처음부터 센다", () => {
        const scenes = build({
          denies: [
            at("10:00", { call: "one" }),
            at("10:10", { call: "two", session: "sess-0002" }),
          ],
        });

        expect(nthByCall(scenes)).toEqual([
          ["two", 1],
          ["one", 1],
        ]);
      });
    });

    context("어느 훅인지 모르는 줄에 규칙 값 둘이 섞인 경우", () => {
      it("규칙 값마다 따로 센다", () => {
        const unknown = (time: string, id: string, rule: string) =>
          at(time, { call: id, rule, hook: null });
        const scenes = build({
          denies: [
            unknown("10:00", "first", "lone-a"),
            unknown("10:10", "second", "lone-b"),
            unknown("10:20", "third", "lone-a"),
          ],
          events: session([
            call("first", "msg-1"),
            call("second", "msg-2"),
            call("third", "msg-3"),
          ]),
        });

        expect(nthByCall(scenes)).toEqual([
          ["third", 2],
          ["second", 1],
          ["first", 1],
        ]);
      });
    });
  });

  describe("막은 패턴", () => {
    const cases: { when: string; over: Partial<Deny>; pattern: string }[] = [
      {
        when: "규칙 값에 훅 이름과 상세가 같이 든 경우",
        over: { rule: "sample-guard/pattern-a", hook: null },
        pattern: "pattern-a",
      },
      {
        when: "규칙 값이 막는 패턴의 id인 경우",
        over: { rule: "sample-pattern-id" },
        pattern: "sample-pattern-id",
      },
      {
        when: "규칙 값이 훅 이름뿐인 경우",
        over: { rule: "sample-guard" },
        pattern: "",
      },
      {
        when: "훅 이름 키가 없고 규칙 값이 훅 이름뿐인 경우",
        over: { rule: "sample-guard", hook: null },
        pattern: "",
      },
      {
        when: "어느 훅인지 모르고 규칙 값이 막는 패턴의 id인 경우",
        over: { rule: "sample-pattern-id", hook: null },
        pattern: "sample-pattern-id",
      },
    ];

    for (const { when, over, pattern } of cases) {
      context(when, () => {
        it(`「${pattern}」를 낸다`, () => {
          expect(build({ denies: [deny(over)] })[0]?.pattern).toBe(pattern);
        });
      });
    }
  });

  describe("바로 다음에 한 일", () => {
    const next = deny({ call: "next", rule: "sample-guard/pattern-b" });
    const cases: {
      when: string;
      input: Parameters<typeof build>[0];
      expected: Pick<Scene, "next" | "nextPattern">;
    }[] = [
      {
        when: "세션 기록이 없는 경우",
        input: { events: null },
        expected: { next: "no-record", nextPattern: null },
      },
      {
        when: "거절 줄에 부른 번호가 없는 경우",
        input: { denies: [deny({ call: null })], events: session(BLOCKED) },
        expected: { next: "no-record", nextPattern: null },
      },
      {
        when: "막힌 호출을 세션 기록에서 못 찾은 경우",
        input: { events: session([call("next", "msg-2"), result("next")]) },
        expected: { next: "no-record", nextPattern: null },
      },
      {
        when: "같은 훅의 다른 상세에 다시 막힌 경우",
        input: {
          others: [next],
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            result("next", true),
          ]),
        },
        expected: { next: "blocked-again", nextPattern: "pattern-b" },
      },
      {
        when: "다른 훅에 막힌 경우",
        input: {
          others: [deny({ call: "next", hook: "other-guard" })],
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            result("next", true),
          ]),
        },
        expected: { next: "blocked-other", nextPattern: null },
      },
      {
        when: "다음 호출을 다른 훅과 같은 훅이 같이 막은 경우",
        input: {
          others: [deny({ call: "next", hook: "other-guard" }), next],
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            result("next", true),
          ]),
        },
        expected: { next: "blocked-again", nextPattern: "pattern-b" },
      },
      {
        when: "다음 호출이 막히지 않고 실패한 경우",
        input: {
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            result("next", true),
          ]),
        },
        expected: { next: "failure", nextPattern: null },
      },
      {
        when: "다음 호출보다 사람이 친 줄이 먼저인 경우",
        input: {
          events: session([
            ...BLOCKED,
            typed,
            call("next", "msg-2"),
            result("next"),
          ]),
        },
        expected: { next: "user-interrupted", nextPattern: null },
      },
      {
        when: "다음 호출 뒤에 사람이 친 줄이 있는 경우",
        input: {
          events: session([
            ...BLOCKED,
            call("next", "msg-2"),
            typed,
            result("next"),
          ]),
        },
        expected: { next: "success", nextPattern: null },
      },
      {
        when: "다음 호출이 없고 마지막 행동이 3분 전인 경우",
        input: { events: session(BLOCKED, 3) },
        expected: { next: "running", nextPattern: null },
      },
      {
        when: "다음 호출이 없고 마지막 행동이 20분 전인 경우",
        input: { events: session(BLOCKED, 20) },
        expected: { next: "none", nextPattern: null },
      },
      {
        when: "다음 호출의 결과가 없고 마지막 행동이 1분 전인 경우",
        input: { events: session([...BLOCKED, call("next", "msg-2")], 1) },
        expected: { next: "running", nextPattern: null },
      },
      {
        when: "다음 호출의 결과가 없고 마지막 행동이 20분 전인 경우",
        input: { events: session([...BLOCKED, call("next", "msg-2")], 20) },
        expected: { next: "no-record", nextPattern: null },
      },
      {
        when: "막힌 호출의 결과 줄이 없는 경우",
        input: {
          events: session([
            call("blocked", "msg-1"),
            call("next", "msg-2"),
            result("next"),
          ]),
        },
        expected: { next: "success", nextPattern: null },
      },
    ];

    for (const { when, input, expected } of cases) {
      context(when, () => {
        it(`${expected.next}로 낸다`, () => {
          expect(build(input)[0]).toMatchObject(expected);
        });
      });
    }

    context("어느 훅인지 모르는 줄인 경우", () => {
      it("규칙 값이 같은 막힘만 또 막힘으로 본다", () => {
        const unknown = (id: string, rule: string) =>
          deny({ call: id, rule, hook: null });
        const events = session([
          ...BLOCKED,
          call("same", "msg-2"),
          result("same", true),
          call("different", "msg-3"),
          result("different", true),
        ]);
        const scenes = build({
          denies: [
            unknown("blocked", "id-a"),
            unknown("same", "id-a"),
            unknown("different", "id-b"),
          ],
          events,
        });

        expect(
          Object.fromEntries(scenes.map((scene) => [scene.call, scene.next])),
        ).toEqual({
          blocked: "blocked-again",
          same: "blocked-other",
          different: "none",
        });
      });
    });
  });

  context(
    "같은 메시지에서 낸 호출이 둘 더 있고 하나는 성공하고 하나는 다른 훅에 막힌 경우",
    () => {
      it("같이 낸 호출로 세고 다음 행동으로 보지 않는다", () => {
        const scenes = build({
          others: [deny({ call: "beside-blocked", hook: "other-guard" })],
          events: session([
            call("blocked", "msg-1"),
            result("blocked", true),
            call("beside-passed", "msg-1"),
            call("beside-blocked", "msg-1"),
            result("beside-passed"),
            result("beside-blocked", true),
            call("next", "msg-2"),
            result("next", true),
          ]),
        });

        expect(scenes[0]).toMatchObject({
          together: 1,
          alongside: 2,
          next: "failure",
        });
      });
    },
  );

  context(
    "한 메시지에서 두 호출이 같은 훅에 막히고 그중 하나는 거절 줄이 둘인 경우",
    () => {
      it("장면은 호출마다 하나이고 같이 막힌 수는 둘이다", () => {
        const scenes = build({
          denies: [
            deny(),
            deny({ rule: "sample-guard/pattern-b" }),
            deny({ call: "second" }),
          ],
          events: session([
            call("blocked", "msg-1"),
            call("second", "msg-1"),
            call("passed", "msg-1"),
            result("blocked", true),
            result("second", true),
            result("passed"),
          ]),
        });

        expect(
          scenes.map(({ together, alongside }) => [together, alongside]),
        ).toEqual([
          [2, 1],
          [2, 1],
        ]);
      });
    },
  );

  context("세션 기록이 없는 경우", () => {
    it("같이 막힌 수는 1로, 같이 낸 수는 모름으로 낸다", () => {
      expect(build({ events: null })[0]).toMatchObject({
        together: 1,
        alongside: null,
      });
    });
  });

  context("장면이 여럿인 경우", () => {
    it("나중에 막힌 것부터 놓는다", () => {
      const scenes = build({
        denies: [
          deny({ call: "first", atMs: 1 }),
          deny({ call: "third", atMs: 3 }),
          deny({ call: "second", atMs: 2 }),
        ],
      });

      expect(scenes.map((scene) => scene.call)).toEqual([
        "third",
        "second",
        "first",
      ]);
    });
  });
});

describe("직후 결과마다의 수", () => {
  context("한 메시지에서 같이 막힌 두 장면의 결과가 서로 다른 경우", () => {
    const typedBetween = [
      call("before-typed", "msg-1"),
      call("after-typed", "msg-1"),
      result("before-typed", true),
      typed,
      result("after-typed", true),
    ];
    const succeeded = [call("next", "msg-2"), result("next")];
    const cases: {
      when: string;
      newer: "before-typed" | "after-typed";
      events: SessionEvent[];
      next: NextKey;
    }[] = [
      {
        when: "더 새 장면이 진행 중인 경우",
        newer: "after-typed",
        events: session(typedBetween, 1),
        next: "user-interrupted",
      },
      {
        when: "더 새 장면이 성공인 경우",
        newer: "after-typed",
        events: session([...typedBetween, ...succeeded]),
        next: "success",
      },
      {
        when: "더 새 장면이 사용자 개입인 경우",
        newer: "before-typed",
        events: session([...typedBetween, ...succeeded]),
        next: "user-interrupted",
      },
    ];

    for (const { when, newer, events, next } of cases) {
      context(when, () => {
        it(`${next} 하나로 센다`, () => {
          const { callOf, ...prepared } = prepare({
            denies: ["before-typed", "after-typed"].map((id) =>
              deny({ call: id, atMs: id === newer ? 2 : 1 }),
            ),
            events,
          });

          expect(countNexts({ ...prepared, followUpOf: callOf })).toEqual([
            { next, blocked: 1 },
          ]);
        });
      });
    }
  });
});

describe("상세마다의 막은 수", () => {
  it("같은 메시지의 같은 상세는 한 번, 다른 상세는 저마다 한 번 센다", () => {
    const { blocks, facts } = prepare({
      denies: [
        deny({ call: "a" }),
        deny({ call: "b" }),
        deny({ call: "b2", rule: "sample-guard/pattern-b" }),
        deny({ call: "c" }),
        deny({ call: "d", rule: "sample-guard" }),
        deny({ call: "f", rule: "sample-guard", hook: null }),
        deny({ call: null, rule: "sample-guard/pattern-c" }),
        deny({ call: null, rule: "sample-guard/pattern-c" }),
        deny({ call: null, rule: "sample-guard/pattern-c" }),
      ],
      events: session([
        call("a", "msg-1"),
        call("b", "msg-1"),
        call("b2", "msg-1"),
        call("c", "msg-2"),
        call("d", "msg-3"),
        call("f", "msg-4"),
      ]),
    });

    expect(patternCounts({ blocks, facts })).toEqual([
      { pattern: "pattern-c", blocked: 3 },
      { pattern: "", blocked: 2 },
      { pattern: "pattern-a", blocked: 2 },
      { pattern: "pattern-b", blocked: 1 },
    ]);
  });
});
