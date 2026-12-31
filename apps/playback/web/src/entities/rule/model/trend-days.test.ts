import { describe, expect, it } from "vitest";
import { trendDays } from "./trend-days.ts";
import { context } from "@/shared/test/bdd.ts";

const SHOWN_DAYS = 30;
const FIRST_DAY = 19;

/** 열흘 전부터 오늘까지다. 닷새 전에는 막음이 없다. */
const DAILY = Array.from({ length: 11 }, (_, index) => ({
  day: `2026-12-${FIRST_DAY + index}`,
  blocked: index === 5 ? 0 : 2,
}));

describe("열흘 전에 시작했고 닷새 전에는 막음이 없는 기록", () => {
  context("추세 그림의 서른 날로 편 경우", () => {
    const days = trendDays(DAILY);

    it("시작하기 전의 날은 값이 없고, 시작한 날부터 오늘까지 받은 값이 이어진다", () => {
      expect(days).toHaveLength(SHOWN_DAYS);
      expect(days.slice(0, SHOWN_DAYS - DAILY.length)).toEqual(
        Array.from({ length: SHOWN_DAYS - DAILY.length }, () => null),
      );
      expect(days.slice(-DAILY.length)).toEqual(DAILY);
    });

    it("닷새 전은 0이다", () => {
      expect(days.at(-6)).toEqual({ day: "2026-12-24", blocked: 0 });
    });
  });
});
