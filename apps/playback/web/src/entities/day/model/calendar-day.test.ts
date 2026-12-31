import { describe, expect, it } from "vitest";
import { shiftDay, shortDay } from "./calendar-day.ts";

describe("달력의 날", () => {
  describe("해와 달을 넘겨 옮길 때", () => {
    it("넘어간 해와 달의 날이 된다", () => {
      expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
      expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    });
  });

  describe("짧게 쓸 때", () => {
    it("달과 날만 남는다", () => {
      expect(shortDay("2026-12-30")).toBe("12-30");
    });
  });
});
