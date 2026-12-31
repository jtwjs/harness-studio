import { describe, expect, it } from "bun:test";
import {
  callEvent,
  december,
  denyOf,
  isoOf,
  mainFile,
  passed,
  refused,
  resultEvent,
} from "../../fixtures/session-events.ts";
import type { HookLine } from "../sources/hook-log.ts";
import { context } from "../test/bdd.ts";
import { gatherHookDrift, hookGroupOf } from "./hook-drift.ts";
import { readRange } from "./range-records.ts";

type Input = Parameters<typeof readRange>[0];

const driftOf = (over: Partial<Input>) =>
  Object.fromEntries(
    gatherHookDrift(
      readRange({
        range: { fromMs: december(2, 0), toMs: december(5, 0) },
        files: [],
        denies: [],
        hookLines: [],
        titles: new Map(),
        baseBranches: ["main"],
        judgments: [],
        now: new Date(2026, 11, 20),
        ...over,
      }),
    ).map(({ hook, drifted, seen }) => [
      hook,
      { drifted: [...drifted].toSorted(), seen: [...seen].toSorted() },
    ]),
  );

const lineOf = (
  id: string,
  hook: string,
  outcome: HookLine["outcome"],
  over: Partial<HookLine> = {},
): HookLine => ({
  at: isoOf(december(2, 0)),
  atMs: december(2, 0),
  repo: "sample-repo",
  hook,
  outcome,
  word: outcome,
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

/** 막히고, 막힌 바로 다음 차례에 또 막힌다. */
const blockedTwice = (branch: string, atMs = december(2, 0)) =>
  mainFile(
    [
      ...refused(`${branch}-1`, atMs, { branch }),
      ...refused(`${branch}-2`, atMs + 5 * 60_000, { branch }),
    ],
    `session-${branch}`,
  );
const deniesOfTwice = (branch: string, hook: string, atMs = december(2, 0)) => [
  denyOf(`${branch}-1`, atMs, hook),
  denyOf(`${branch}-2`, atMs + 5 * 60_000, hook),
];

describe("훅마다의 어긋난 작업과 살핀 작업", () => {
  context(
    "또 막힌 작업이 둘인 훅과 하나인 훅, 한 번씩만 막은 훅, 막지 않은 훅이 있는 경우",
    () => {
      const drift = driftOf({
        files: [
          blockedTwice("feature/a"),
          blockedTwice("feature/b"),
          blockedTwice("feature/c"),
          mainFile(
            [
              ...refused("once", december(3, 0), { branch: "feature/a" }),
              ...passed("fixed", december(3, 5), { branch: "feature/a" }),
            ],
            "session-once",
          ),
        ],
        denies: [
          ...deniesOfTwice("feature/a", "two-guard"),
          ...deniesOfTwice("feature/b", "two-guard"),
          ...deniesOfTwice("feature/c", "one-guard"),
          denyOf("once", december(3, 0), "once-guard"),
        ],
        hookLines: [
          lineOf("fixed", "quiet-hook", "passed"),
          lineOf("fixed", "two-guard", "passed"),
          lineOf("fixed", "one-guard", "passed"),
        ],
      });

      it("훅마다 자기에게 이어서 또 막힌 작업만 어긋난 작업이다", () => {
        expect(drift["two-guard"]?.drifted).toEqual([
          "b:feature/a",
          "b:feature/b",
        ]);
        expect(drift["one-guard"]?.drifted).toEqual(["b:feature/c"]);
        expect(drift["once-guard"]?.drifted).toEqual([]);
        expect(drift["quiet-hook"]?.drifted).toEqual([]);
      });

      it("그 훅이 돌았거나 막은 작업이 살핀 작업이다", () => {
        expect(drift["one-guard"]?.seen).toEqual([
          "b:feature/a",
          "b:feature/c",
        ]);
        expect(drift["once-guard"]?.seen).toEqual(["b:feature/a"]);
        expect(drift["quiet-hook"]?.seen).toEqual(["b:feature/a"]);
      });
    },
  );

  context("훅 둘이 같이 막고 다음 차례에는 하나만 막은 경우", () => {
    it("또 막은 훅에서만 어긋난 작업이다", () => {
      const drift = driftOf({
        files: [blockedTwice("feature/a")],
        denies: [
          ...deniesOfTwice("feature/a", "again-guard"),
          denyOf("feature/a-1", december(2, 0), "beside-guard"),
        ],
      });

      expect(drift["again-guard"]?.drifted).toEqual(["b:feature/a"]);
      expect(drift["beside-guard"]).toEqual({
        drifted: [],
        seen: ["b:feature/a"],
      });
    });
  });

  context("한 메시지에서 나란히 부른 행동 둘이 같은 훅에 막힌 경우", () => {
    it("어긋난 작업이 아니다", () => {
      const together = { message: "msg-together" };
      const drift = driftOf({
        files: [
          mainFile([
            callEvent("left", december(2, 0), together),
            callEvent("right", december(2, 0), together),
            resultEvent("left", december(2, 1), { failed: true }),
            resultEvent("right", december(2, 1), { failed: true }),
          ]),
        ],
        denies: [
          denyOf("left", december(2, 0), "pair-guard"),
          denyOf("right", december(2, 0), "pair-guard"),
        ],
      });

      expect(drift["pair-guard"]).toEqual({
        drifted: [],
        seen: ["b:feature/a"],
      });
    });
  });

  context("또 막힌 때가 고른 기간의 끝에 걸친 경우", () => {
    const BEFORE_START = december(2, -2);
    const BEFORE_END = december(5, -2);

    it("또 막힌 때가 기간 안이면 어긋난 작업이고, 밖이면 아니다", () => {
      const drift = driftOf({
        files: [
          blockedTwice("feature/a", BEFORE_START),
          blockedTwice("feature/b", BEFORE_END),
        ],
        denies: [
          ...deniesOfTwice("feature/a", "edge-guard", BEFORE_START),
          ...deniesOfTwice("feature/b", "edge-guard", BEFORE_END),
        ],
      });

      expect(drift["edge-guard"]).toEqual({
        drifted: ["b:feature/a"],
        seen: ["b:feature/a", "b:feature/b"],
      });
    });
  });

  context("한 세션이 브랜치 둘을 차례로 거친 경우", () => {
    it("훅이 돈 때의 브랜치의 작업만 살핀 작업이다", () => {
      const drift = driftOf({
        files: [
          mainFile([
            ...passed("first", december(2, 0), { branch: "feature/a" }),
            ...passed("second", december(2, 5), { branch: "feature/b" }),
          ]),
        ],
        hookLines: [lineOf("second", "late-hook", "passed")],
      });

      expect(drift["late-hook"]?.seen).toEqual(["b:feature/b"]);
    });
  });

  context("기준 브랜치의 세션에서 또 막힌 경우", () => {
    it("작업이 아니라서 어느 쪽에도 들지 않는다", () => {
      const drift = driftOf({
        files: [blockedTwice("main"), blockedTwice("feature/a")],
        denies: [
          ...deniesOfTwice("main", "base-guard"),
          ...deniesOfTwice("feature/a", "base-guard"),
        ],
      });

      expect(drift["base-guard"]).toEqual({
        drifted: ["b:feature/a"],
        seen: ["b:feature/a"],
      });
    });
  });

  context("훅이 건너뛴 줄만 있거나 기간 밖에서만 돈 경우", () => {
    it("살핀 작업이 아니다", () => {
      const drift = driftOf({
        files: [
          mainFile([
            ...passed("inside", december(2, 0)),
            ...passed("later", december(6, 0)),
          ]),
        ],
        hookLines: [
          lineOf("inside", "skipping-hook", "skipped"),
          lineOf("later", "later-hook", "passed", {
            at: isoOf(december(6, 0)),
            atMs: december(6, 0),
          }),
        ],
      });

      expect(drift["skipping-hook"]?.seen ?? []).toEqual([]);
      expect(drift["later-hook"]?.seen ?? []).toEqual([]);
    });
  });

  context("막은 훅을 모르는 막힘인 경우", () => {
    it("훅의 줄을 만들지 않는다", () => {
      const drift = driftOf({
        files: [
          mainFile([
            callEvent("a", december(2, 0)),
            resultEvent("a", december(2, 1), {
              failed: true,
              blockedBy: { via: "unknown" },
            }),
          ]),
        ],
      });

      expect(drift).toEqual({});
    });
  });
});

describe("훅의 묶음", () => {
  it("어긋난 작업의 수를 막은 수보다 먼저 본다", () => {
    expect(hookGroupOf({ blocked: 4, drifted: 1 })).toBe("drifted");
    expect(hookGroupOf({ blocked: 4, drifted: 0 })).toBe("not-drifted");
    expect(hookGroupOf({ blocked: 0, drifted: 0 })).toBe("no-block");
  });
});
