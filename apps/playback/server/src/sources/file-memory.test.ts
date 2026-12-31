import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { firstFound, mapInBatches } from "./file-memory.ts";

describe("여럿을 묶음으로 나눠 하기", () => {
  it("한꺼번에 다 하지 않고, 결과를 넘긴 차례로 낸다", async () => {
    const running = { now: 0, most: 0 };
    const items = Array.from({ length: 200 }, (_, index) => index);

    const results = await mapInBatches(items, async (item) => {
      running.now += 1;
      running.most = Math.max(running.most, running.now);
      await Bun.sleep(0);
      running.now -= 1;

      return item * 2;
    });

    expect(results).toEqual(items.map((item) => item * 2));
    expect(running.most).toBeLessThan(100);
  });
});

describe("처음 찾은 값", () => {
  context("값이 앞 파일에 있는 경우와 끝까지 없는 경우", () => {
    it("있으면 그 뒤의 파일을 읽지 않고, 없으면 빈 값을 낸다", async () => {
      const opened: string[] = [];
      const read = (file: string) => {
        opened.push(file);

        return Promise.resolve(file === "b" ? "found" : null);
      };

      expect(await firstFound(["a", "b", "c"], read)).toBe("found");
      expect(opened).toEqual(["a", "b"]);
      expect(await firstFound(["a"], read)).toBeNull();
    });
  });
});
