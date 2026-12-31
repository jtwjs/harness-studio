import { describe, expect, it } from "vitest";
import { placeMarks } from "./block-marks.ts";
import { context } from "@/shared/test/bdd.ts";

const SIZE = { sizeX: 13, pairGapX: 22 };
const mark = (
  id: string,
  kind: string,
  x: number,
  againOf: string | null = null,
) => ({ id, kind, x, againOf });

describe("막힘의 표시", () => {
  context("다른 훅의 표시가 겹치는 경우", () => {
    it("가로 자리는 그대로 두고 위아래로 옮긴다", () => {
      const { groups } = placeMarks(
        [mark("a", "one", 0), mark("b", "two", 5), mark("c", "one", 40)],
        SIZE,
      );

      expect(groups).toEqual([
        { ids: ["a"], x: 0, level: 0, paired: false },
        { ids: ["b"], x: 5, level: 1, paired: false },
        { ids: ["c"], x: 40, level: 0, paired: false },
      ]);
    });
  });

  context("같은 훅의 표시가 13px 안에 여럿인 경우", () => {
    it("첫 자리에 하나로 묶고 다음 자리부터는 따로 둔다", () => {
      const { groups } = placeMarks(
        [mark("a", "one", 0), mark("b", "one", 12), mark("c", "one", 13)],
        SIZE,
      );

      expect(groups.map(({ ids, x }) => [ids, x])).toEqual([
        [["a", "b"], 0],
        [["c"], 13],
      ]);
    });
  });

  context("같은 훅에 또 막힌 표시가 떨어져 있는 경우", () => {
    it("앞의 표시와 잇는다", () => {
      const { groups, links } = placeMarks(
        [mark("a", "one", 0), mark("b", "two", 60), mark("c", "one", 90, "a")],
        SIZE,
      );

      expect(groups.map(({ paired }) => paired)).toEqual([false, false, false]);
      expect(links).toEqual([{ from: 0, to: 2 }]);
    });
  });

  context("또 막힌 표시가 앞의 표시와 묶인 경우", () => {
    it("둘로 띄워 그릴 묶음으로 내고, 띄운 폭에 겹치는 표시를 위아래로 옮긴다", () => {
      const { groups, links } = placeMarks(
        [mark("a", "one", 0), mark("b", "one", 3, "a"), mark("c", "two", 30)],
        SIZE,
      );

      expect(groups).toEqual([
        { ids: ["a", "b"], x: 0, level: 0, paired: true },
        { ids: ["c"], x: 30, level: 1, paired: false },
      ]);
      expect(links).toEqual([]);
    });
  });
});
