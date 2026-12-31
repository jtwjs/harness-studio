import { describe, expect, it } from "vitest";
import type { Count } from "@/shared/api";
import { activityLevel } from "./activity-level.ts";
import { context } from "@/shared/test/bdd.ts";

const values = (...numbers: number[]): Count[] =>
  numbers.map((value) => ({ value }));

describe("날짜 띠의 한 칸", () => {
  context("0이 아닌 날이 여덟이고 0인 날과 기록 없는 날이 섞인 경우", () => {
    it("0이 아닌 날끼리만 견줘 넷으로 나눈다", () => {
      const counts: Count[] = [
        ...values(0, 80, 10, 0, 20, 70, 0, 30, 60, 0, 40, 50, 0, 0, 0),
        { none: "no-record" },
      ];

      expect(
        values(10, 20, 30, 40, 50, 60, 70, 80).map((count) =>
          activityLevel(count, counts),
        ),
      ).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
      expect(activityLevel({ value: 0 }, counts)).toBe(0);
    });
  });

  context("수가 없는 날인 경우", () => {
    it("0과 가르고, 세는 중인 것과 기록이 없는 것도 가른다", () => {
      const counts = values(0, 10);

      expect(activityLevel({ none: "counting" }, counts)).toBe("counting");
      expect(activityLevel({ none: "no-record" }, counts)).toBe("none");
      expect(activityLevel({ none: "unreadable" }, counts)).toBe("none");
    });
  });
});
