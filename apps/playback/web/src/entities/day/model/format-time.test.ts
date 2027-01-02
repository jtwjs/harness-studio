import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatClockSeconds,
  formatLength,
  formatMonthDay,
} from "./format-time.ts";
import { context } from "@/shared/test/bdd.ts";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

describe("행동의 때", () => {
  context("이 컴퓨터의 시간대로 아침 9시 36분인 경우", () => {
    it("두 자리씩 09:36으로 쓴다", () => {
      const atMs = new Date(2026, 11, 1, 9, 36, 59).getTime();

      expect(formatClock(atMs)).toBe("09:36");
    });
  });

  context("이어진 막힘처럼 초까지 가려야 하는 경우", () => {
    it("초도 두 자리로 쓴다", () => {
      const atMs = new Date(2026, 11, 1, 9, 36, 5).getTime();

      expect(formatClockSeconds(atMs)).toBe("09:36:05");
    });
  });

  context("자정인 경우", () => {
    it("24:00이 아니라 00:00으로 쓴다", () => {
      expect(formatClock(new Date(2026, 11, 1).getTime())).toBe("00:00");
    });
  });
});

describe("행동의 길이", () => {
  context("1분이 안 되는 경우", () => {
    it("초로 쓰고 1초가 안 되면 0이라고 쓰지 않는다", () => {
      expect(formatLength(12 * SECOND_MS + 900)).toBe("12초");
      expect(formatLength(200)).toBe("1초 미만");
    });
  });

  context("1분을 넘고 한 시간이 안 되는 경우", () => {
    it("남는 초를 버리고 분으로 쓴다", () => {
      expect(formatLength(6 * MINUTE_MS)).toBe("6분");
      expect(formatLength(HOUR_MS - 1)).toBe("59분");
    });
  });

  context("한 시간이 넘는 경우", () => {
    it("시간과 분으로 쓰고 분이 없으면 시간만 쓴다", () => {
      expect(formatLength(HOUR_MS + 5 * MINUTE_MS)).toBe("1시간 5분");
      expect(formatLength(2 * HOUR_MS)).toBe("2시간");
    });
  });
});

describe("해를 뺀 날", () => {
  it("앞의 0을 떼고 1월 2일로 쓴다", () => {
    expect(formatMonthDay("2027-01-02")).toBe("1월 2일");
    expect(formatMonthDay("2026-12-29")).toBe("12월 29일");
  });
});
