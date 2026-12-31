import { describe, expect, it } from "vitest";
import { stackBars } from "./stacked-bars.ts";
import { context } from "@/shared/test/bdd.ts";

describe("훅 막음과 규칙 위반을 쌓은 막대", () => {
  context("가장 많은 칸도 자리에 드는 경우", () => {
    it("하나에 3px로 그리고, 하나뿐인 것도 4px는 보인다", () => {
      expect(
        stackBars(
          [
            { hook: 1, rule: 16 },
            { hook: 2, rule: 0 },
            { hook: 0, rule: 0 },
          ],
          { height: 70, most: 17 },
        ),
      ).toEqual([
        { hook: 4, rule: 48 },
        { hook: 6, rule: 0 },
        { hook: 0, rule: 0 },
      ]);
    });
  });

  context("가장 많은 칸이 자리를 넘는 경우", () => {
    const bars = stackBars(
      [
        { hook: 1, rule: 200 },
        { hook: 50, rule: 0 },
        { hook: 1, rule: 0 },
      ],
      { height: 70, most: 201 },
    );

    it("자리 안으로 줄이고, 적은 것도 4px는 남긴다", () => {
      for (const { hook, rule } of bars) {
        expect(hook + rule).toBeLessThanOrEqual(70);
      }
      expect(bars.map(({ hook }) => hook >= 4)).toEqual([true, true, true]);
    });

    it("많은 칸이 더 높다", () => {
      const [most, middle, least] = bars.map(({ hook, rule }) => hook + rule);

      expect(most).toBeGreaterThan(middle ?? NaN);
      expect(middle).toBeGreaterThan(least ?? NaN);
    });
  });

  context("줄마다 따로 그리고 `most`가 같은 경우", () => {
    it("같은 수의 높이가 같다", () => {
      const size = { height: 24, most: 30 };

      expect(stackBars([{ hook: 12, rule: 0 }], size)).toEqual(
        stackBars(
          [
            { hook: 12, rule: 0 },
            { hook: 30, rule: 0 },
          ],
          size,
        ).slice(0, 1),
      );
    });
  });
});
