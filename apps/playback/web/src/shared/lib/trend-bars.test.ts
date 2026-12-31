import { describe, expect, it } from "vitest";
import { trendBars } from "./trend-bars.ts";
import { context } from "@/shared/test/bdd.ts";

const SIZE = { step: 4, height: 20 };

describe("날마다의 막은 수", () => {
  context("기록이 시작되기 전의 날과 0인 날과 막은 날이 섞인 경우", () => {
    it("기록 전의 날은 비우고, 0인 날은 이어진 바닥선으로, 막은 날은 가장 큰 날에 견준 높이로 그린다", () => {
      expect(trendBars([null, 0, 10, 5], SIZE)).toEqual([
        { index: 1, value: 0, x: 4, y: 18, width: 4, height: 2 },
        { index: 2, value: 10, x: 8, y: 0, width: 3, height: 20 },
        { index: 3, value: 5, x: 12, y: 10, width: 3, height: 10 },
      ]);
    });
  });

  context("가장 큰 날에 견줘 아주 적게 막은 날인 경우", () => {
    it("0인 날과 갈리게 5px로 그린다", () => {
      expect(trendBars([100, 1], SIZE)[1]).toMatchObject({ y: 15, height: 5 });
    });
  });

  context("모든 날이 0인 경우", () => {
    it("바닥선만 그린다", () => {
      expect(trendBars([0, 0], SIZE).map(({ height }) => height)).toEqual([
        2, 2,
      ]);
    });
  });
});
