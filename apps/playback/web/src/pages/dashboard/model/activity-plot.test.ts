import { describe, expect, it } from "vitest";

import { countTicks } from "./activity-plot";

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
