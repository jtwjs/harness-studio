import { describe, expect, it } from "vitest";
import { formatBlockedRate, formatViolationRate } from "./format-ratio.ts";
import { context } from "@/shared/test/bdd.ts";

describe("위반 비율", () => {
  context("위반 6 · 지킴 44인 경우", () => {
    it("정수 %다", () => {
      expect(formatViolationRate({ part: 6, whole: 50 })).toBe("12%");
    });
  });
});

describe("막은 비율", () => {
  context("실행 300 · 막음 10인 경우", () => {
    it("소수 한 자리 %다", () => {
      expect(formatBlockedRate({ part: 10, whole: 300 })).toBe("3.3%");
    });
  });

  context("막음이 없는 실행 40인 경우", () => {
    it("센 0이라 0.0%다", () => {
      expect(formatBlockedRate({ part: 0, whole: 40 })).toBe("0.0%");
    });
  });
});

describe("위반 비율과 막은 비율", () => {
  context("나눌 수가 0인 경우", () => {
    it("0%가 아니라 값이 없다", () => {
      expect(formatViolationRate({ part: 0, whole: 0 })).toBeNull();
      expect(formatBlockedRate({ part: 0, whole: 0 })).toBeNull();
    });
  });
});
