import { describe, expect, it } from "vitest";
import { createDayScale } from "./time-scale.ts";
import { context } from "@/shared/test/bdd.ts";

const minutes = (count: number) => count * 60_000;
const span = (start: number, end: number) => ({
  startMs: minutes(start),
  endMs: minutes(end),
});
const dayScaleOf = (spans: { startMs: number; endMs: number }[]) =>
  createDayScale({ spans, foldAfterMs: minutes(5), foldX: 40 });
const scaleOf = (spans: { startMs: number; endMs: number }[]) =>
  dayScaleOf(spans)(100);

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
      const scale = dayScaleOf([span(0, 2), span(8, 10)])(1);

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

  context("같은 하루를 여러 폭으로 보는 경우", () => {
    it("앞에서 본 폭이 다음 폭의 자리를 바꾸지 않는다", () => {
      const atWidth = dayScaleOf([span(8, 10), span(0, 2), span(16, 17)]);
      const startsOf = (minuteX: number) => {
        const { toX, folds, widthX } = atWidth(minuteX);

        return [toX(minutes(8)), ...folds.map(({ startX }) => startX), widthX];
      };

      expect(startsOf(100).map(Math.round)).toEqual([240, 200, 440, 580]);
      expect(startsOf(10).map(Math.round)).toEqual([60, 20, 80, 130]);
      expect(startsOf(100).map(Math.round)).toEqual([240, 200, 440, 580]);
    });
  });

  context("행동이 늘어난 하루를 다시 받은 경우", () => {
    it("늘어난 행동까지로 처음과 끝과 접은 틈을 다시 셈한다", () => {
      const before = [span(10, 12), span(30, 31)];
      const beforeScale = scaleOf(before);
      const grown = scaleOf([
        ...before,
        span(20, 22),
        span(0, 1),
        span(45, 46),
      ]);
      const foldsOf = ({ folds }: typeof grown) =>
        folds.map(({ startMs, endMs }) => [startMs, endMs]);

      expect(foldsOf(beforeScale)).toEqual([[12, 30].map(minutes)]);
      expect([grown.startMs, grown.endMs]).toEqual([0, 46].map(minutes));
      expect(foldsOf(grown)).toEqual(
        [
          [1, 10],
          [12, 20],
          [22, 30],
          [31, 45],
        ].map((gap) => gap.map(minutes)),
      );
      expect(grown.widthX).toBeCloseTo(7 * 100 + 4 * 40);
    });
  });
});
