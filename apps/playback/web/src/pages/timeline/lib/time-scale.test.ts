import { describe, expect, it } from "vitest";
import { createTimeScale } from "./time-scale.ts";
import { context } from "@/shared/test/bdd.ts";

const minutes = (count: number) => count * 60_000;
const span = (start: number, end: number) => ({
  startMs: minutes(start),
  endMs: minutes(end),
});
const scaleOf = (spans: { startMs: number; endMs: number }[]) =>
  createTimeScale({
    spans,
    foldAfterMs: minutes(5),
    minuteX: 100,
    foldX: 40,
  });

describe("하루의 시간 축", () => {
  context("아무 네모도 없는 틈이 6분인 곳과 4분인 곳이 있는 경우", () => {
    const scale = scaleOf([span(0, 2), span(8, 10), span(14, 15)]);

    it("6분 틈만 정해진 폭으로 접는다", () => {
      expect(
        scale.folds.map(({ startMs, endMs, startX }) => [
          startMs,
          endMs,
          Math.round(startX),
        ]),
      ).toEqual([[minutes(2), minutes(8), 200]]);
      expect(
        [0, 2, 8, 10, 14].map((at) => Math.round(scale.toX(minutes(at)))),
      ).toEqual([0, 200, 240, 440, 840]);
      expect(scale.widthX).toBeCloseTo(940);
    });

    it("자리를 때로 되돌린다", () => {
      expect([0, 220, 240, 840].map((x) => Math.round(scale.toMs(x)))).toEqual(
        [0, 5, 8, 14].map(minutes),
      );
    });
  });

  context("틈이 꼭 5분인 경우", () => {
    it("접지 않는다", () => {
      expect(scaleOf([span(0, 1), span(6, 7)]).folds).toEqual([]);
    });
  });

  context("많이 좁혀 접은 폭이 5분의 폭보다 넓어지는 경우", () => {
    it("접은 틈을 5분의 폭까지만 그린다", () => {
      const scale = createTimeScale({
        spans: [span(0, 2), span(8, 10)],
        foldAfterMs: minutes(5),
        minuteX: 1,
        foldX: 40,
      });

      expect(scale.toX(minutes(8))).toBeCloseTo(7);
      expect(scale.widthX).toBeCloseTo(9);
    });
  });

  context("긴 네모가 다른 네모의 틈을 덮은 경우", () => {
    it("접지 않는다", () => {
      expect(scaleOf([span(0, 20), span(1, 2), span(19, 21)]).folds).toEqual(
        [],
      );
    });
  });
});
