import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";

import {
  type ActivityBar,
  activityPlot,
  countTicks,
  spansOf,
} from "./activity-plot";

const barsOf = (...bars: [ActivityBar["state"], number][]): ActivityBar[] =>
  bars.map(([state, total], index) => ({
    startMs: index,
    endMs: index + 1,
    state,
    total,
  }));
const lineOf = (barCounts: number[]) => ({
  key: "sample",
  name: "sample",
  colorIndex: 0,
  barCounts,
  total: 0,
});
const WIDE = { width: 600, isNarrowWindow: false };
const NARROW = { width: 300, isNarrowWindow: true };

describe("활동의 눈금", () => {
  it.each([
    { most: 1647, ticks: [0, 500, 1000, 1500, 2000] },
    { most: 1979, ticks: [0, 750, 1500, 2250, 3000] },
    { most: 220, ticks: [0, 75, 150, 225, 300] },
    { most: 3, ticks: [0, 1, 2, 3, 4] },
  ])("가장 많은 칸이 $most", ({ most, ticks }) => {
    expect(countTicks(most)).toEqual(ticks);
  });
});

describe("활동의 막대 위에 쓰는 수", () => {
  const bars = barsOf(["counted", 3], ["counted", 9], ["counted", 5]);

  it.each([
    { period: "7일", days: 7, size: NARROW, counted: [3, 9, 5] },
    { period: "넓은 창의 하루", days: 1, size: WIDE, counted: [3, 9, 5] },
    { period: "좁은 창의 하루", days: 1, size: NARROW, counted: [9] },
    { period: "30일", days: 30, size: WIDE, counted: [9] },
  ] as const)("$period", ({ days, size, counted }) => {
    const shown = activityPlot(bars, { ...size, days }).bars.filter(
      ({ isCounted }) => isCounted,
    );

    expect(shown.map(({ total }) => total)).toEqual(counted);
  });
});

describe("프로젝트의 선", () => {
  it("센 칸만 잇는다", () => {
    const bars = barsOf(
      ["no-record", 0],
      ["counted", 4],
      ["counted", 0],
      ["to-come", 0],
    );
    const points = activityPlot(bars, { ...WIDE, days: 30 }).pointsOf(
      lineOf([0, 4, 0, 0]),
    );

    expect(points.map(({ index }) => index)).toEqual([1, 2]);
  });

  context("센 칸이 하나뿐이라 이을 것이 없는 경우", () => {
    it.each([1, 30] as const)("%i일에도 점을 찍는다", (days) => {
      const bars = barsOf(["no-record", 0], ["counted", 4], ["to-come", 0]);

      expect(activityPlot(bars, { ...WIDE, days }).hasDots).toBe(true);
    });
  });

  context("센 칸이 둘 이상인 경우", () => {
    it.each([
      { period: "하루에는 점이 없다", days: 1, hasDots: false },
      { period: "7일에는 점을 찍는다", days: 7, hasDots: true },
      { period: "30일에는 점이 없다", days: 30, hasDots: false },
    ] as const)("$period", ({ days, hasDots }) => {
      const bars = barsOf(["counted", 4], ["counted", 2], ["to-come", 0]);

      expect(activityPlot(bars, { ...WIDE, days }).hasDots).toBe(hasDots);
    });
  });
});

describe("그래프의 바닥", () => {
  it("기록 없는 칸과 아직 오지 않은 칸을 센 칸과 가른다", () => {
    const { unrecordedX, startedX } = spansOf(
      barsOf(
        ["no-record", 0],
        ["no-record", 0],
        ["counted", 4],
        ["to-come", 0],
      ),
      400,
    );

    expect(unrecordedX).toBeGreaterThan(100);
    expect(unrecordedX).toBeLessThanOrEqual(200);
    expect(startedX).toBe(300);
  });

  context("모든 칸을 센 경우", () => {
    it("센 칸의 바닥이 끝까지 이어진다", () => {
      expect(spansOf(barsOf(["counted", 4], ["counted", 0]), 400)).toEqual({
        unrecordedX: 0,
        startedX: 400,
      });
    });
  });
});
