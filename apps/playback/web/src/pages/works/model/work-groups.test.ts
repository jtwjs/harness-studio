import { describe, expect, test } from "vitest";
import { samplePeriod } from "@/entities/day/api/period.msw.ts";
import { groupWorks } from "./work-groups.ts";

describe("여러 날의 작업 묶음", () => {
  test("어긋난 작업 · 막혔지만 또 막히지 않음 · 막힘 없음으로 가르고 막힘 수를 더한다", () => {
    expect(
      groupWorks(samplePeriod.works).map(({ key, works, blocks }) => ({
        key,
        works: works.map((work) => work.key),
        blocks,
      })),
    ).toEqual([
      { key: "drifted", works: ["work-list", "work-cart"], blocks: 4 },
      {
        key: "blocked",
        works: ["work-search", "work-login", "work-order"],
        blocks: 4,
      },
      { key: "calm", works: ["work-notes"], blocks: 0 },
    ]);
  });

  describe("막히지 않았지만 어긋났다고 온 작업인 경우", () => {
    test("답이 말한 대로 어긋난 작업에 둔다", () => {
      const [calm] = samplePeriod.works.slice(-1);
      if (!calm) throw new Error("견본에 작업이 없다");
      const [drifted, , rest] = groupWorks([{ ...calm, drifted: true }]);

      expect(drifted?.works).toHaveLength(1);
      expect(rest?.works).toEqual([]);
    });
  });
});
