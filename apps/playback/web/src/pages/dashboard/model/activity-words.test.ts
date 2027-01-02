import { describe, expect, it } from "vitest";

import { hasBarWords } from "./activity-words";

describe("활동의 칸 아래에 쓰는 때", () => {
  it.each([
    { period: "하루", days: 1, count: 24, isNarrowWindow: false, every: 3 },
    { period: "7일", days: 7, count: 7, isNarrowWindow: true, every: 1 },
    {
      period: "넓은 창의 30일",
      days: 30,
      count: 30,
      isNarrowWindow: false,
      every: 5,
    },
    {
      period: "좁은 창의 30일",
      days: 30,
      count: 30,
      isNarrowWindow: true,
      every: 7,
    },
  ] as const)("$period", ({ days, count, isNarrowWindow, every }) => {
    const shown = Array.from({ length: count }, (_, index) => index).filter(
      (index) => hasBarWords(index, { days, isNarrowWindow }),
    );

    expect(shown).toEqual(
      Array.from({ length: Math.ceil(count / every) }, (_, nth) => nth * every),
    );
  });
});
