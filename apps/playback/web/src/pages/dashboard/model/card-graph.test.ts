import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";

import type { ActivityBar } from "./activity-plot";
import { graphPlot, graphTicks } from "./card-graph";

const HOUR_MS = 3_600_000;
const MONDAY_MS = Date.parse("2026-12-28T00:00:00");

const hoursOf = (totals: number[]): ActivityBar[] =>
  totals.map((total, index) => ({
    startMs: MONDAY_MS + index * HOUR_MS,
    endMs: MONDAY_MS + (index + 1) * HOUR_MS,
    state: "counted",
    total,
  }));

describe("카드의 작은 그래프", () => {
  it("행동이 많은 칸의 막대가 더 높고, 행동이 없는 칸에는 막대가 없다", () => {
    const { bars } = graphPlot(hoursOf([10, 0, 40, 20]), 200);
    const heights = bars.map(({ height }) => height);

    expect(bars.map(({ index }) => index)).toEqual([0, 2, 3]);
    expect(heights.toSorted((a, b) => a - b)).toEqual([
      heights[0],
      heights[2],
      heights[1],
    ]);
    expect(new Set(heights).size).toBe(3);
  });

  context("7일을 고른 경우", () => {
    it("요일마다 행동한 날인지를 가른다", () => {
      const totals = Array.from({ length: 48 }, (_, hour) =>
        hour === 30 ? 5 : 0,
      );

      expect(
        graphTicks(hoursOf(totals), 7).map(({ words, isActiveDay }) => ({
          words,
          isActiveDay,
        })),
      ).toEqual([
        { words: "월", isActiveDay: false },
        { words: "화", isActiveDay: true },
      ]);
    });
  });
});
