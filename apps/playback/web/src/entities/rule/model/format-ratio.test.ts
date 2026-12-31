import { describe, expect, test } from "vitest";
import { formatBlockedRate, formatViolationRate } from "./format-ratio.ts";

describe("어김 6 · 지킴 44", () => {
  describe("위반율을 쓸 경우", () => {
    test("정수 %다", () => {
      expect(formatViolationRate({ part: 6, whole: 50 })).toBe("12%");
    });
  });
});

describe("실행 300 · 차단 10", () => {
  describe("차단율을 쓸 경우", () => {
    test("소수 한 자리 %다", () => {
      expect(formatBlockedRate({ part: 10, whole: 300 })).toBe("3.3%");
    });
  });
});

describe("차단이 없는 실행 40", () => {
  describe("차단율을 쓸 경우", () => {
    test("센 0이라 0.0%다", () => {
      expect(formatBlockedRate({ part: 0, whole: 40 })).toBe("0.0%");
    });
  });
});

describe("나눌 수가 0인 비율", () => {
  describe("비율을 쓸 경우", () => {
    test("0%가 아니라 값이 없다", () => {
      expect(formatViolationRate({ part: 0, whole: 0 })).toBeNull();
      expect(formatBlockedRate({ part: 0, whole: 0 })).toBeNull();
    });
  });
});
