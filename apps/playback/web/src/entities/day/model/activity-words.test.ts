import { describe, expect, it } from "vitest";
import { activityWords } from "./activity-words.ts";
import { context } from "@/shared/test/bdd.ts";

const NO_RECORD = { none: "no-record" } as const;
const COUNTING = { none: "counting" } as const;

describe("날짜 띠의 한 날을 읽는 글", () => {
  context("행동과 막음을 센 날인 경우", () => {
    it("0도 수로 쓴다", () => {
      expect(
        activityWords({
          day: "2026-12-29",
          actions: { value: 412 },
          blocks: { value: 9 },
        }),
      ).toBe("12-29 · 행동 412 · 훅 막음 9");
      expect(
        activityWords({
          day: "2026-12-28",
          actions: { value: 0 },
          blocks: { value: 0 },
        }),
      ).toBe("12-28 · 행동 0 · 훅 막음 0");
    });
  });

  context("기록이 시작되기 전의 날인 경우", () => {
    it("0이 아니라 기록 없음으로 쓴다", () => {
      expect(
        activityWords({
          day: "2026-12-01",
          actions: NO_RECORD,
          blocks: NO_RECORD,
        }),
      ).toBe("12-01 · 기록 없음");
    });
  });

  context("막은 수의 기록만 없는 날인 경우", () => {
    it("행동의 수를 쓰고 막음만 기록 없음으로 쓴다", () => {
      expect(
        activityWords({
          day: "2026-12-10",
          actions: { value: 30 },
          blocks: NO_RECORD,
        }),
      ).toBe("12-10 · 행동 30 · 훅 막음 기록 없음");
    });
  });

  context("아직 세는 중인 날인 경우", () => {
    it("집계 중으로 쓴다", () => {
      expect(
        activityWords({
          day: "2026-12-29",
          actions: COUNTING,
          blocks: COUNTING,
        }),
      ).toBe("12-29 · 집계 중");
    });
  });
});
