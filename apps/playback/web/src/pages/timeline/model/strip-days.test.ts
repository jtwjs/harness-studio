import { describe, expect, it } from "vitest";
import { dayIndexAt, stripDays } from "./strip-days.ts";
import { context } from "@/shared/test/bdd.ts";

const TODAY = "2026-12-29";
const endsOf = (days: string[]) => [days.length, days[0], days.at(-1)];

describe("날짜 띠에 보일 날", () => {
  context("고른 날이 오늘이거나 오늘로 끝나는 30일 안인 경우", () => {
    it("오늘로 끝나는 30일을 이른 날부터 낸다", () => {
      for (const day of [TODAY, "2026-11-30"]) {
        expect(endsOf(stripDays({ today: TODAY, day, count: 30 }))).toEqual([
          30,
          "2026-11-30",
          TODAY,
        ]);
      }
    });
  });

  context("고른 날이 그 30일의 바로 앞날인 경우", () => {
    it("그날로 끝나는 앞의 30일을 낸다", () => {
      expect(
        endsOf(stripDays({ today: TODAY, day: "2026-11-29", count: 30 })),
      ).toEqual([30, "2026-10-31", "2026-11-29"]);
    });
  });

  context("폭이 모자라 스무 날만 보이는 경우", () => {
    it("오늘을 끝에 두고 스무 날씩 끊는다", () => {
      expect(
        endsOf(stripDays({ today: TODAY, day: TODAY, count: 20 })),
      ).toEqual([20, "2026-12-10", TODAY]);
      expect(
        endsOf(stripDays({ today: TODAY, day: "2026-12-09", count: 20 })),
      ).toEqual([20, "2026-11-20", "2026-12-09"]);
    });
  });
});

describe("띠에서 누른 자리의 날", () => {
  context("칸의 위나 칸 사이의 틈을 누른 경우", () => {
    it("가장 가까운 칸을 고른다", () => {
      expect(dayIndexAt(5, 30)).toBe(0);
      expect(dayIndexAt(12, 30)).toBe(0);
      expect(dayIndexAt(13, 30)).toBe(1);
      expect(dayIndexAt(14 * 26 + 5, 30)).toBe(26);
    });
  });

  context("첫 칸의 앞이나 끝 칸의 뒤를 누른 경우", () => {
    it("첫 칸이나 끝 칸을 고른다", () => {
      expect(dayIndexAt(-4, 30)).toBe(0);
      expect(dayIndexAt(900, 30)).toBe(29);
    });
  });
});
