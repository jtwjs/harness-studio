import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { changeColors, fillColors, readColors } from "./project-colors.ts";

const NOTHING = new Map<string, number | null>();
const SIX = ["/a", "/b", "/c", "/d", "/e", "/f"];
const without = (clones: string[], clone: string) =>
  clones.filter((other) => other !== clone);

describe("프로젝트의 색", () => {
  it("추가한 차례로 앞의 색부터 준다", () => {
    expect([...fillColors(NOTHING, ["/b", "/a"])]).toEqual([
      ["/b", 0],
      ["/a", 1],
    ]);
  });

  context("색이 다른 셋 가운데 첫째를 뺀 경우", () => {
    const three = ["/a", "/b", "/c"];
    const removed = changeColors(NOTHING, three, ["/b", "/c"]);

    it("남은 둘의 색이 그대로다", () => {
      expect([removed.get("/b"), removed.get("/c")]).toEqual([1, 2]);
    });

    it("새것을 추가하고 첫째를 되돌리면, 첫째는 전의 색이고 넷이 모두 다르다", () => {
      const withNew = changeColors(removed, ["/b", "/c"], ["/b", "/c", "/new"]);
      const back = changeColors(
        withNew,
        ["/b", "/c", "/new"],
        ["/b", "/c", "/new", "/a"],
      );

      expect(Object.fromEntries(back)).toEqual({
        "/a": 0,
        "/b": 1,
        "/c": 2,
        "/new": 3,
      });
    });
  });

  context("여섯 색을 다 쓰는 것 가운데 하나를 뺀 경우", () => {
    const five = without(SIX, "/c");
    const removed = changeColors(NOTHING, SIX, five);
    const withNew = changeColors(removed, five, [...five, "/new"]);

    it("새것이 뺀 것의 색을 쓰고, 되돌린 것은 회색이고, 나머지는 그대로다", () => {
      const back = changeColors(
        withNew,
        [...five, "/new"],
        [...five, "/new", "/c"],
      );

      expect(Object.fromEntries(back)).toEqual({
        "/a": 0,
        "/b": 1,
        "/new": 2,
        "/c": null,
        "/d": 3,
        "/e": 4,
        "/f": 5,
      });
    });

    it("새것과 뺀 것을 한 번에 추가하면, 뺀 것은 전의 색이고 새것은 회색이다", () => {
      const both = changeColors(removed, five, [...five, "/new", "/c"]);

      expect([both.get("/c"), both.get("/new")]).toEqual([2, null]);
    });
  });

  context("회색인 것이 있는데 색이 빈 경우", () => {
    const seven = [...SIX, "/gray"];
    const six = without(seven, "/a");
    const freed = changeColors(NOTHING, seven, six);

    it("회색 그대로다", () => {
      expect(freed.get("/gray")).toBeNull();
      expect(fillColors(freed, six).get("/gray")).toBeNull();
    });

    it("빼고 다시 추가하면 색을 새로 받는다", () => {
      const five = without(six, "/gray");
      const dropped = changeColors(freed, six, five);

      expect(dropped.has("/gray")).toBe(false);
      expect(changeColors(dropped, five, six).get("/gray")).toBe(0);
    });
  });

  context("기억한 색이 틀렸거나 겹친 경우", () => {
    it("틀린 것만 버리고, 겹치면 먼저 추가한 것이 갖는다", () => {
      const kept = readColors(
        { "/late": 1, "/early": 1, "/big": 6, "/half": 0.5, "/gray": null },
        ["/early", "/late", "/big", "/half", "/gray"],
      );

      expect(Object.fromEntries(kept)).toEqual({ "/early": 1, "/gray": null });
    });
  });

  context("뺀 프로젝트의 기억한 색이 추가한 것과 겹친 경우", () => {
    it("추가한 것이 갖는다", () => {
      const kept = readColors({ "/gone": 1, "/here": 1 }, ["/here"]);

      expect(Object.fromEntries(kept)).toEqual({ "/here": 1 });
    });
  });
});
