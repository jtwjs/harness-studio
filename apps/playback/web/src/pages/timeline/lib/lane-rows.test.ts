import { describe, expect, it } from "vitest";
import { assignRows } from "./lane-rows.ts";
import { context } from "@/shared/test/bdd.ts";

const block = (id: string, owner: string, startMs: number, endMs: number) => ({
  id,
  owner,
  startMs,
  endMs,
});

describe("한 단계 칸의 네모", () => {
  context("때가 겹치는 네모가 있는 경우", () => {
    it("겹친 것만 새 줄에 두고, 끝난 때에 시작하면 그 줄을 다시 쓴다", () => {
      const { rows, rowCount } = assignRows([
        block("a", "one", 0, 10),
        block("b", "two", 5, 20),
        block("c", "three", 10, 12),
      ]);

      expect([...rows]).toEqual([
        ["a", 0],
        ["b", 1],
        ["c", 0],
      ]);
      expect(rowCount).toBe(2);
    });
  });

  context("같은 에이전트의 앞 줄이 비어 있는 경우", () => {
    it("더 앞의 줄이 비어도 앞에 쓰던 줄에 둔다", () => {
      const { rows } = assignRows([
        block("a", "one", 0, 10),
        block("b", "two", 5, 8),
        block("c", "two", 12, 14),
      ]);

      expect(rows.get("c")).toBe(1);
    });
  });
});
