import { describe, expect, it } from "vitest";
import { samplePeriod } from "@/entities/day/api/period.msw.ts";
import { groupWorks } from "./work-groups.ts";
import { context } from "@/shared/test/bdd.ts";

describe("여러 날의 작업 묶음", () => {
  context("막히지 않았지만 어긋났다고 온 작업인 경우", () => {
    it("답이 말한 대로 어긋난 작업에 둔다", () => {
      const [calm] = samplePeriod.works.slice(-1);
      if (!calm) throw new Error("견본에 작업이 없다");
      const [drifted, , rest] = groupWorks([{ ...calm, drifted: true }]);

      expect(drifted?.works).toHaveLength(1);
      expect(rest?.works).toEqual([]);
    });
  });
});
