import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import {
  HOOK_ROW,
  RULE_ROW,
  type Row,
  UNKNOWN_HOOK_ROW,
} from "@/shared/test/rule-samples.ts";
import { sortRows } from "./sort-rows.ts";

const ROWS: Row[] = [
  {
    ...HOOK_ROW,
    id: "b-few",
    status: "again-in-session",
    blocked: { value: 9 },
    blockedRate: { part: 9, whole: 10 },
  },
  {
    ...HOOK_ROW,
    id: "c-many",
    status: "never-hit",
    blocked: { value: 100 },
    blockedRate: { part: 100, whole: 1_000 },
  },
  { ...RULE_ROW, id: "a-rule", status: "watching" },
  { ...UNKNOWN_HOOK_ROW, blocked: { value: 5_000 } },
];

const idsBy = (order: Parameters<typeof sortRows>[1]) =>
  sortRows(ROWS, order).map(({ id }) => id);

describe("막음이 적은 훅 · 많은 훅 · 막음이 없는 문서 규칙 · 막음이 가장 많은 훅 모름", () => {
  context("막음이 많은 차례로 놓은 경우", () => {
    it("많은 것이 위이고, 값이 없는 줄이 그 뒤, 훅 모름이 맨 아래다", () => {
      expect(idsBy({ column: "blocked", direction: "descending" })).toEqual([
        "c-many",
        "b-few",
        "a-rule",
        "",
      ]);
    });
  });

  context("막음이 적은 차례로 놓은 경우", () => {
    it("적은 것이 위이고, 값이 없는 줄과 훅 모름은 그대로 뒤에 있다", () => {
      expect(idsBy({ column: "blocked", direction: "ascending" })).toEqual([
        "b-few",
        "c-many",
        "a-rule",
        "",
      ]);
    });
  });

  context("막은 비율이 큰 차례로 놓은 경우", () => {
    it("막음의 수가 아니라 비율이 큰 것이 위다", () => {
      expect(idsBy({ column: "blockedRate", direction: "descending" })).toEqual(
        ["b-few", "c-many", "a-rule", ""],
      );
    });
  });

  context("이름의 차례로 놓은 경우", () => {
    it("이름의 차례이고 훅 모름은 맨 아래다", () => {
      expect(idsBy({ column: "name", direction: "ascending" })).toEqual([
        "a-rule",
        "b-few",
        "c-many",
        "",
      ]);
    });
  });

  context("상태의 차례를 거꾸로 놓은 경우", () => {
    it("받은 상태의 차례가 뒤집히고 훅 모름은 맨 아래다", () => {
      expect(idsBy({ column: "status", direction: "descending" })).toEqual([
        "a-rule",
        "c-many",
        "b-few",
        "",
      ]);
    });
  });
});
