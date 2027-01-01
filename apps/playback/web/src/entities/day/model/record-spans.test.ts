import { describe, expect, it } from "vitest";

import { context } from "@/shared/test/bdd.ts";

import { recordSpans } from "./record-spans.ts";
import { slotAxis } from "./slot-axis.ts";
import type { BarCounts } from "./stacked-bars.ts";

const COLUMN_X = 10;
const BAR: BarCounts = { hook: 1 };
const ZERO: BarCounts = { hook: 0 };

const spansOf = (bars: BarCounts[], comeCount = bars.length) =>
  recordSpans(bars, {
    axis: slotAxis(bars.length * COLUMN_X, bars.length),
    comeCount,
  }).map(({ isRecorded, left, right }) => [
    isRecorded ? "기록 있음" : "기록 없음",
    left,
    right,
  ]);

describe("기록이 있는 칸과 없는 칸의 자리", () => {
  context("막음 기록 앞에 막음이 있는 칸이 하나 있는 경우", () => {
    it("「기록 없음」의 자리가 그 막대의 앞뒤에서 2px 떨어진다", () => {
      expect(spansOf([null, null, BAR, null, null, ZERO])).toEqual([
        ["기록 없음", 0, 18],
        ["기록 있음", 20, 28],
        ["기록 없음", 30, 48],
        ["기록 있음", 50, 60],
      ]);
    });

    it("아직 오지 않은 칸은 「기록 없음」의 자리에 넣지 않는다", () => {
      expect(spansOf([BAR, null, null, null], 2)).toEqual([
        ["기록 있음", 0, 8],
        ["기록 없음", 10, 18],
      ]);
    });
  });

  context("모든 칸에 기록이 없는 경우", () => {
    it("오지 않은 칸까지 한 자리다", () => {
      expect(spansOf([null, null, null], 1)).toEqual([["기록 없음", 0, 30]]);
    });
  });
});
