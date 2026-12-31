import { describe, expect, it } from "vitest";

import { detailLines } from "./detail-lines.ts";
import { context } from "@/shared/test/bdd.ts";

describe("상세의 줄", () => {
  context("이름을 모르는 훅 둘이 한 행동을 막은 경우", () => {
    it("두 줄의 키가 다르다", () => {
      const run = {
        hook: "",
        tool: "Edit",
        blocks: [{ call: "edit-1", at: "2026-12-01T01:00:00Z", again: false }],
        end: "success" as const,
      };
      const lines = detailLines({ runs: [run, run], violations: [] });

      expect(new Set(lines.map(({ key }) => key)).size).toBe(2);
    });
  });
});
