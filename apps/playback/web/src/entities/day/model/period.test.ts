import { describe, expect, it } from "vitest";
import {
  countInSlots,
  laterPeriod,
  movePeriod,
  periodDays,
  periodSlots,
} from "./period.ts";
import { context } from "@/shared/test/bdd.ts";

const at = (text: string) => new Date(text).getTime();

describe("고른 기간", () => {
  context("12-30으로 끝나는 7일인 경우", () => {
    it("이른 날부터 일곱 날이다", () => {
      expect(periodDays("2026-12-30", 7)).toEqual([
        "2026-12-24",
        "2026-12-25",
        "2026-12-26",
        "2026-12-27",
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
      ]);
    });

    it("앞뒤로 가면 날이 겹치지 않는 이레다", () => {
      expect(movePeriod("2026-12-30", 7, -1)).toBe("2026-12-23");
      expect(movePeriod("2026-12-23", 7, 1)).toBe("2026-12-30");
    });
  });

  context("달을 넘는 30일과 하루인 경우", () => {
    it("달을 넘어 센다", () => {
      expect(periodDays("2026-12-15", 30).at(0)).toBe("2026-11-16");
      expect(periodDays("2026-12-15", 30)).toHaveLength(30);
      expect(movePeriod("2026-12-15", 30, -1)).toBe("2026-11-15");
      expect(periodDays("2026-12-01", 1)).toEqual(["2026-12-01"]);
      expect(movePeriod("2026-12-01", 1, -1)).toBe("2026-11-30");
    });
  });
});

describe("뒤 기간", () => {
  context("읽은 날이 12-30인 7일인 경우", () => {
    it("넘으면 읽은 날에서 멈추고, 읽은 날이면 갈 곳이 없다", () => {
      expect(laterPeriod("2026-12-20", 7, "2026-12-30")).toBe("2026-12-27");
      expect(laterPeriod("2026-12-27", 7, "2026-12-30")).toBe("2026-12-30");
      expect(laterPeriod("2026-12-30", 7, "2026-12-30")).toBeNull();
    });
  });
});

describe("막대의 칸", () => {
  it("하루는 30분, 7일은 한 시간, 30일은 하루에 하나다", () => {
    const [day, week, month] = [
      periodSlots("2026-12-30", 1),
      periodSlots("2026-12-30", 7),
      periodSlots("2026-12-30", 30),
    ];

    expect([day.length, week.length, month.length]).toEqual([48, 168, 30]);
    expect(day.at(0)).toEqual({
      startMs: at("2026-12-30T00:00:00"),
      endMs: at("2026-12-30T00:30:00"),
    });
    expect(week.at(0)).toEqual({
      startMs: at("2026-12-24T00:00:00"),
      endMs: at("2026-12-24T01:00:00"),
    });
    expect(month.at(-1)).toEqual({
      startMs: at("2026-12-30T00:00:00"),
      endMs: at("2026-12-31T00:00:00"),
    });
  });

  context("칸의 처음에 걸친 때와 기간 밖의 때가 섞인 경우", () => {
    it("처음은 그 칸에, 끝은 다음 칸에 세고 밖의 것은 세지 않는다", () => {
      const slots = periodSlots("2026-12-30", 1);
      const counts = countInSlots(
        slots,
        [
          "2026-12-29T23:59:59",
          "2026-12-30T11:00:00",
          "2026-12-30T11:29:59",
          "2026-12-30T11:30:00",
          "2026-12-31T00:00:00",
        ].map((text) => new Date(text).toISOString()),
      );

      expect(counts).toHaveLength(48);
      expect(counts.slice(22, 24)).toEqual([2, 1]);
      expect(counts.reduce((sum, count) => sum + count, 0)).toBe(3);
    });
  });
});
