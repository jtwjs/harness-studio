import { describe, expect, it } from "vitest";
import { periodSlots } from "@/entities/day";
import { slotsOfWork } from "./slot-axis.ts";
import { context } from "@/shared/test/bdd.ts";

const iso = (text: string) => new Date(text).toISOString();
const slots = periodSlots("2026-12-01", 7);

describe("일한 때에 걸친 칸", () => {
  context("기간 안에서 시작하고 끝난 경우", () => {
    it("시작한 칸부터 끝난 칸까지다", () => {
      expect(
        slotsOfWork(slots, {
          startedAt: iso("2026-11-25T01:30:00"),
          endedAt: iso("2026-11-25T03:10:00"),
        }),
      ).toEqual({ first: 1, last: 3 });
    });
  });

  context("칸이 바뀌는 때에 끝난 경우", () => {
    it("다음 칸에 들지 않는다", () => {
      expect(
        slotsOfWork(slots, {
          startedAt: iso("2026-11-25T01:00:00"),
          endedAt: iso("2026-11-25T02:00:00"),
        }),
      ).toEqual({ first: 1, last: 1 });
    });
  });

  context("기간의 앞에서 시작해 뒤에서 끝난 경우", () => {
    it("기간의 처음과 끝에서 자른다", () => {
      expect(
        slotsOfWork(slots, {
          startedAt: iso("2026-10-01T00:00:00"),
          endedAt: iso("2026-12-04T00:00:00"),
        }),
      ).toEqual({ first: 0, last: slots.length - 1 });
    });
  });
});
