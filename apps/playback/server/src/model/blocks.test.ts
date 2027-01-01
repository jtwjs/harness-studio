import { describe, expect, it } from "bun:test";
import { denyOf, isoOf, SAMPLE_HOOK } from "../../fixtures/session-events.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";
import { context } from "../test/bdd.ts";
import { type BlockedResult, gatherBlocks } from "./blocks.ts";

const START_MS = new Date(2026, 11, 1, 10).getTime();
const at = (seconds: number) => START_MS + seconds * 1000;

const HARNESS_FILE = {
  via: "file",
  hook: "file-guard",
  from: "harness",
} as const;
const OUTSIDE = { via: "outside" } as const;
const UNKNOWN = { via: "unknown" } as const;

const blockedResult = (
  call: string,
  seconds: number,
  blockedBy: BlockedResult["blockedBy"] = UNKNOWN,
  session = "sess-1",
): BlockedResult => ({ session, call, atMs: at(seconds), blockedBy });

const deny = (
  call: string | null,
  seconds: number,
  over: Partial<Deny> = {},
): Deny => ({ ...denyOf("", at(seconds)), call, ...over });

/** 어느 훅의 것인지 줄만 보고는 모르는 거절이다. */
const unnamed = (call: string | null, seconds: number, rule = "pattern-a") =>
  deny(call, seconds, { hook: null, rule });

const blockedLine = (call: string, hook = SAMPLE_HOOK): HookLine => ({
  at: isoOf(START_MS),
  atMs: START_MS,
  repo: "sample-repo",
  hook,
  outcome: "blocked",
  word: "blocked",
  session: "sess-1",
  test: false,
  call,
  branch: "feature/a",
  stage: null,
  stageBy: null,
  mainRepo: null,
  track: null,
});

const gather = (over: Partial<Parameters<typeof gatherBlocks>[0]>) =>
  gatherBlocks({ denies: [], hookLines: [], results: [], ...over }).toSorted(
    (a, b) =>
      a.atMs - b.atMs ||
      (`${a.kind} ${a.hook}` < `${b.kind} ${b.hook}` ? -1 : 1),
  );
const hooksOf = (over: Parameters<typeof gather>[0]) =>
  gather(over).map(({ kind, hook }) => [kind, hook]);
const callsOf = (over: Parameters<typeof gather>[0]) =>
  gather(over).map((block) => [block.deny?.rule ?? null, block.call]);

describe("막힘 하나로 잇기", () => {
  context("부른 번호가 없는 거절 줄과 막힌 결과가 2초 벌어진 경우", () => {
    it("막힘 하나이고 그 결과의 부른 번호를 갖는다", () => {
      const line = deny(null, 0);

      expect(
        gather({ denies: [line], results: [blockedResult("a", 2)] }),
      ).toEqual([
        {
          kind: "hook",
          hook: SAMPLE_HOOK,
          call: "a",
          session: "sess-1",
          atMs: at(0),
          deny: line,
          guessed: false,
        },
      ]);
    });
  });

  it.each([
    ["3초 벌어짐", blockedResult("a", 3), 1],
    ["4초 벌어짐", blockedResult("a", 4), 2],
    ["세션이 다름", blockedResult("a", 1, UNKNOWN, "sess-2"), 2],
  ] as const)(
    "세션이 같고 3초 안인 것만 잇는다: %s",
    (_name, result, count) => {
      expect(
        gather({ denies: [deny(null, 0)], results: [result] }),
      ).toHaveLength(count);
    },
  );

  context("짝이 될 것이 여럿인 경우", () => {
    it("때의 차이가 작은 쌍부터 잇고 한 줄은 한 번만 쓴다", () => {
      expect(
        callsOf({
          denies: [unnamed(null, 0, "first"), unnamed(null, 3, "second")],
          results: [blockedResult("a", 2), blockedResult("b", 4)],
        }),
      ).toEqual([
        ["first", "a"],
        ["second", "b"],
      ]);
    });

    it("차이가 같으면 거절 줄보다 늦은 결과와 잇는다", () => {
      expect(
        callsOf({
          denies: [unnamed(null, 2, "only")],
          results: [blockedResult("early", 1), blockedResult("late", 3)],
        }),
      ).toEqual([
        [null, "early"],
        ["only", "late"],
      ]);
    });
  });

  context("결과의 부른 번호에 이미 거절 줄이 있는 경우", () => {
    it("번호가 없는 다른 거절 줄을 그 결과와 잇지 않는다", () => {
      expect(
        callsOf({
          denies: [unnamed("a", 0, "named"), unnamed(null, 1, "loose")],
          results: [blockedResult("a", 1)],
        }),
      ).toEqual([
        ["named", "a"],
        ["loose", null],
      ]);
    });
  });
});

describe("막은 훅 가르기", () => {
  context(
    "거절 줄로는 훅을 모르고 훅 기록에 그 번호의 막음이 있는 경우",
    () => {
      it("막음이 하나이면 그 훅이다", () => {
        expect(
          hooksOf({
            denies: [unnamed("a", 0)],
            hookLines: [
              blockedLine("a"),
              { ...blockedLine("a", "other-guard"), outcome: "passed" },
            ],
          }),
        ).toEqual([["hook", SAMPLE_HOOK]]);
      });

      it("막음이 둘이면 막힌 결과로 가르고, 결과도 없으면 훅 모름이다", () => {
        const denies = [unnamed("a", 0)];
        const hookLines = [blockedLine("a"), blockedLine("a", "other-guard")];

        expect(
          hooksOf({
            denies,
            hookLines,
            results: [blockedResult("a", 0, HARNESS_FILE)],
          }),
        ).toEqual([["hook", "file-guard"]]);
        expect(hooksOf({ denies, hookLines })).toEqual([["hook-unknown", ""]]);
      });
    },
  );

  context(
    "이은 거절 줄로는 훅을 모르고 결과에 하네스 훅의 파일이 있는 경우",
    () => {
      it("그 훅의 막힘 하나이고 추정이 아니다", () => {
        expect(
          gather({
            denies: [unnamed(null, 0)],
            results: [blockedResult("a", 1, HARNESS_FILE)],
          }),
        ).toMatchObject([
          { kind: "hook", hook: "file-guard", call: "a", guessed: false },
        ]);
      });
    },
  );

  context("거절 줄과 훅 기록이 없고 막힌 결과만 있는 경우", () => {
    it.each([
      ["하네스 훅의 파일", HARNESS_FILE, "hook", "file-guard", false],
      [
        "따로 둔 훅의 파일",
        { via: "file", hook: "own-guard", from: "own" },
        "hook-outside",
        "",
        false,
      ],
      ["따로 둔 훅의 글", OUTSIDE, "hook-outside", "", false],
      [
        "기록에 없는 이름",
        { via: "name", hook: "nowhere" },
        "hook-unknown",
        "",
        false,
      ],
      [
        "표에 있는 글",
        { via: "text", hook: "text-guard" },
        "hook",
        "text-guard",
        true,
      ],
      ["모르는 글", UNKNOWN, "hook-unknown", "", false],
    ] as const)("%s", (_name, blockedBy, kind, hook, guessed) => {
      expect(gather({ results: [blockedResult("a", 0, blockedBy)] })).toEqual([
        {
          kind,
          hook,
          call: "a",
          session: "sess-1",
          atMs: at(0),
          deny: null,
          guessed,
        },
      ]);
    });

    it("하네스가 아닌 플러그인의 훅은 세지 않는다", () => {
      const blockedBy = {
        via: "file",
        hook: "plugin-guard",
        from: "other-plugin",
      } as const;

      expect(gather({ results: [blockedResult("a", 0, blockedBy)] })).toEqual(
        [],
      );
    });

    it("글 머리의 이름이 다른 줄에 나온 훅이면 그 훅이다", () => {
      const results = [
        blockedResult("a", 0, { via: "name", hook: SAMPLE_HOOK }),
      ];

      expect(
        hooksOf({ results, hookLines: [blockedLine("elsewhere")] }),
      ).toContainEqual(["hook", SAMPLE_HOOK]);
      expect(gather({ results, denies: [deny("b", 9)] })).toMatchObject([
        { hook: SAMPLE_HOOK, call: "a" },
        { hook: SAMPLE_HOOK, call: "b" },
      ]);
    });
  });

  context("훅 기록의 막음과 막힌 결과가 같은 번호로 있는 경우", () => {
    it("글로 훅을 몰라도 훅 기록의 훅으로 한 번만 센다", () => {
      expect(
        hooksOf({
          hookLines: [blockedLine("a")],
          results: [blockedResult("a", 0)],
        }),
      ).toEqual([["hook", SAMPLE_HOOK]]);
    });
  });
});

describe("행동 하나를 훅 여럿이 막은 막힘", () => {
  it("하네스 훅마다 하나씩이다", () => {
    expect(
      hooksOf({
        denies: [
          deny("a", 0),
          deny("a", 0, { hook: "other-guard", rule: "other-guard" }),
        ],
      }),
    ).toEqual([
      ["hook", "other-guard"],
      ["hook", SAMPLE_HOOK],
    ]);
  });

  it.each([
    ["하네스 훅", deny("a", 0), ["hook", SAMPLE_HOOK]],
    [
      "따로 둔 훅",
      deny("a", 0, { origin: "project", hook: "own-guard", rule: "own-guard" }),
      ["hook-outside", ""],
    ],
  ] as const)(
    "거절 줄이 한 훅만 대도 훅 기록에만 있는 다른 훅의 막음을 센다: %s",
    (_name, line, denied) => {
      expect(
        hooksOf({
          denies: [line],
          hookLines: [blockedLine("a", "other-guard")],
        }),
      ).toEqual([["hook", "other-guard"], [...denied]]);
    },
  );

  it.each([
    ["거절 줄", { denies: [deny("a", 0)] }],
    ["훅 기록", { hookLines: [blockedLine("a")] }],
  ])(
    "하네스 훅이 있어도 따로 둔 훅의 막힘을 하나 더 둔다: %s",
    (_name, logs) => {
      expect(
        hooksOf({ ...logs, results: [blockedResult("a", 0, OUTSIDE)] }),
      ).toEqual([
        ["hook", SAMPLE_HOOK],
        ["hook-outside", ""],
      ]);
    },
  );

  it("따로 둔 훅의 거절 줄과 막힌 결과가 같은 번호로 있어도 하나다", () => {
    const own = { origin: "project", hook: "own-guard", rule: "own-guard" };

    expect(
      callsOf({
        denies: [
          deny("a", 0, own),
          deny("a", 0, { ...own, hook: "own-other", rule: "own-guard" }),
        ],
        results: [
          blockedResult("a", 0, OUTSIDE),
          blockedResult("b", 60, OUTSIDE),
        ],
      }),
    ).toEqual([
      ["own-guard", "a"],
      [null, "b"],
    ]);
  });
});
