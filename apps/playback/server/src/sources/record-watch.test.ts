import { describe, expect, it } from "bun:test";
import type { ChangeEvent } from "../contract.ts";
import { context } from "../test/bdd.ts";
import { createRecordWatch, findChanges, type Marks } from "./record-watch.ts";

const marks = (sizes: Record<string, number>, mtimeMs = 1): Marks =>
  new Map(
    Object.entries(sizes).map(([path, size]) => [path, { size, mtimeMs }]),
  );

describe("앞뒤로 본 파일을 견주기", () => {
  it("새것 · 커진 것 · 줄어든 것 · 때만 바뀐 것 · 지운 것을 읽을 자리와 함께 낸다", () => {
    const before = marks({ same: 5, grown: 5, shrunk: 5, touched: 5, gone: 5 });
    const after: Marks = new Map([
      ...marks({ same: 5, grown: 9, shrunk: 2, added: 3 }),
      ...marks({ touched: 5 }, 2),
    ]);

    expect(findChanges(before, after)).toEqual([
      { path: "grown", fromByte: 5 },
      { path: "shrunk", fromByte: 0 },
      { path: "added", fromByte: 0 },
      { path: "touched", fromByte: 0 },
      { path: "gone", fromByte: 0 },
    ]);
    expect(findChanges(after, after)).toEqual([]);
  });
});

/** 가짜 보기에 타이머가 없어, 타이머 한 번이면 이어진 약속이 다 끝나 있다. */
const settle = () => Bun.sleep(0);

const LIST = "projects.json";
const UNADDED = "unadded";
/** 목록은 그대로라는 알림이다. */
const changed = (...projects: string[]): ChangeEvent => ({
  projects,
  listChanged: false,
});

const watching = () => {
  const state = {
    seen: marks({ a: 1 }),
    looks: 0,
    waits: 0,
    looking: 0,
    mostLooking: 0,
    fails: false,
  };
  let next: (() => void) | undefined;
  const watch = createRecordWatch({
    look: async () => {
      state.looks += 1;
      state.looking += 1;
      state.mostLooking = Math.max(state.mostLooking, state.looking);
      await Promise.resolve();
      state.looking -= 1;
      if (state.fails) throw new Error("못 봄");

      return state.seen;
    },
    eventOf: (changes) =>
      Promise.resolve({
        projects: changes
          .map(({ path }) => path)
          .filter((path) => path !== LIST && path !== UNADDED),
        listChanged: changes.some(({ path }) => path === LIST),
      }),
    wait: () =>
      new Promise<void>((done) => {
        state.waits += 1;
        next = done;
      }),
  });
  const hear = () => {
    const heard: ChangeEvent[] = [];

    return { heard, stop: watch.listen((event) => heard.push(event)) };
  };
  const tick = async () => {
    await settle();
    next?.();
    await settle();
  };

  return { state, watch, hear, tick };
};

describe("기록을 되풀이해 보기", () => {
  context("듣는 쪽이 없는 경우", () => {
    it("보지 않는다", async () => {
      const { state } = watching();
      await settle();

      expect(state).toMatchObject({ looks: 0, waits: 0 });
    });
  });

  context("둘이 듣는 경우", () => {
    it("한 번만 보고, 바뀐 것이 있을 때만 둘 모두에게 보낸다", async () => {
      const { state, hear, tick } = watching();
      const first = hear();
      const second = hear();
      await tick();
      expect(first.heard).toEqual([]);

      state.seen = marks({ a: 1, b: 1 });
      await tick();
      await tick();

      expect(first.heard).toEqual([changed("b")]);
      expect(second.heard).toEqual([changed("b")]);
      expect(state).toMatchObject({ looks: 4, mostLooking: 1 });
    });
  });

  context("마지막 하나가 그만 들었다가 다시 듣는 경우", () => {
    it("멈췄다가, 다시 들은 때부터 견준다", async () => {
      const { state, hear, tick } = watching();
      const first = hear();
      const second = hear();
      await tick();
      first.stop();
      state.seen = marks({ a: 1, b: 1 });
      await tick();
      expect(first.heard).toEqual([]);
      expect(second.heard).toEqual([changed("b")]);

      second.stop();
      await tick();
      const { looks } = state;
      await tick();
      expect(state.looks).toBe(looks);

      state.seen = marks({ a: 1, b: 1, c: 1 });
      const again = hear();
      await tick();
      state.seen = marks({ a: 1, b: 1, c: 1, d: 1 });
      await tick();
      expect(again.heard).toEqual([changed("d")]);
      expect(state.mostLooking).toBe(1);
    });
  });

  context("그만 듣자마자 다시 듣는 경우", () => {
    it("확인이 둘로 늘지 않고 바뀐 것을 한 번 보낸다", async () => {
      const { state, hear, tick } = watching();
      hear().stop();
      const { heard } = hear();
      await tick();
      state.seen = marks({ a: 1, b: 1 });
      await tick();
      const { looks } = state;
      await tick();

      expect(heard).toEqual([changed("b")]);
      expect(state.looks).toBe(looks + 1);
      expect(state.mostLooking).toBe(1);
    });
  });

  context("보다가 실패한 경우", () => {
    it("멈추지 않고, 그 사이의 변화를 다음 번에 보낸다", async () => {
      const { state, hear, tick } = watching();
      const { heard } = hear();
      await tick();
      state.fails = true;
      state.seen = marks({ a: 1, b: 1 });
      await tick();
      expect(heard).toEqual([]);

      state.fails = false;
      await tick();
      expect(heard).toEqual([changed("b")]);
    });
  });

  it("바로 알릴 것은 보기를 기다리지 않고 듣는 모두에게 보낸다", () => {
    const { watch, hear } = watching();
    const { heard } = hear();
    watch.announce(changed("a", "b"));

    expect(heard).toEqual([changed("a", "b")]);
  });

  context("목록이 바뀌었는데 알릴 프로젝트가 없는 경우", () => {
    it("목록이 바뀌었다고 알린다", async () => {
      const { state, hear, tick } = watching();
      const { heard } = hear();
      await tick();
      state.seen = marks({ a: 1, [LIST]: 1 });
      await tick();

      expect(heard).toEqual([{ projects: [], listChanged: true }]);
    });
  });

  context("바뀐 것이 있어도 알릴 프로젝트가 없고 목록도 그대로인 경우", () => {
    it("알리지 않는다", async () => {
      const { state, hear, tick } = watching();
      const { heard } = hear();
      await tick();
      state.seen = marks({ a: 1, [UNADDED]: 1 });
      await tick();

      expect(heard).toEqual([]);
    });
  });
});
