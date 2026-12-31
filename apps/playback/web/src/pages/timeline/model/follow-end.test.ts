import { describe, expect, it } from "vitest";
import { followEnd } from "./follow-end.ts";
import { context } from "@/shared/test/bdd.ts";

type Options = Parameters<typeof followEnd>[0];

/** 100까지 봤고 50부터 150까지 보인다. 그 뒤에 200과 300이 붙었다. */
const follow = (over: Partial<Options> = {}) =>
  followEnd({
    starts: [10, 100, 200, 300],
    seenMs: 100,
    view: { startMs: 50, endMs: 150 },
    isHeld: false,
    ...over,
  });

describe("새 행동이 붙은 하루", () => {
  context("앞에 본 마지막 행동이 보이는 경우", () => {
    it("따라간다", () => {
      expect(follow()).toEqual({ follows: true, newCount: 0 });
      expect(follow({ view: { startMs: 100, endMs: 150 } }).follows).toBe(true);
      expect(follow({ view: { startMs: 50, endMs: 100 } }).follows).toBe(true);
    });
  });

  context("앞에 본 마지막 행동이 안 보이거나 범위를 붙잡아 둔 경우", () => {
    it("따라가지 않고 새 행동의 수를 낸다", () => {
      const waiting = { follows: false, newCount: 2 };

      expect(follow({ view: { startMs: 0, endMs: 99 } })).toEqual(waiting);
      expect(follow({ view: { startMs: 101, endMs: 199 } })).toEqual(waiting);
      expect(follow({ isHeld: true })).toEqual(waiting);
    });
  });

  context("마지막 행동이 이미 보이는 경우", () => {
    it("옮기지 않고 알리지도 않는다", () => {
      const still = { follows: false, newCount: 0 };
      const view = { startMs: 250, endMs: 350 };

      expect(follow({ view })).toEqual(still);
      expect(follow({ view, isHeld: true })).toEqual(still);
    });
  });
});

describe("새 행동이 없는 하루", () => {
  it("옮기지 않고 알리지도 않는다", () => {
    const still = { follows: false, newCount: 0 };

    expect(follow({ starts: [10, 100] })).toEqual(still);
    expect(follow({ starts: [] })).toEqual(still);
    expect(
      follow({ starts: [10, 100], view: { startMs: 0, endMs: 5 } }),
    ).toEqual(still);
  });
});
