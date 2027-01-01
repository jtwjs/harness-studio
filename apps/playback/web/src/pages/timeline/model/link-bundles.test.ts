import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import type { BoardLink } from "./board-blocks.ts";
import { bundleLinks } from "./link-bundles.ts";

const link = (
  name: string,
  over: Pick<BoardLink, "work" | "lane"> & Partial<BoardLink>,
): BoardLink => ({
  id: name,
  line: `M0 0H${name}`,
  arrow: `M${name} 0z`,
  ...over,
});
const LIST = { work: "list", lane: "design" } as const;
const CART = { work: "cart", lane: "design" } as const;

describe("행동을 잇는 선의 묶음", () => {
  it("작업과 단계가 모두 같은 선만 한 묶음으로 잇고, 처음 나온 차례로 둔다", () => {
    const bundles = bundleLinks([
      link("1", LIST),
      link("2", CART),
      link("3", { ...LIST, lane: "review" }),
      link("4", LIST),
    ]);

    expect(
      bundles.map(({ work, lane, line, arrow }) => [work, lane, line, arrow]),
    ).toEqual([
      ["list", "design", "M0 0H1M0 0H4", "M1 0zM4 0z"],
      ["cart", "design", "M0 0H2", "M2 0z"],
      ["list", "review", "M0 0H3", "M3 0z"],
    ]);
    expect(new Set(bundles.map(({ id }) => id)).size).toBe(3);
  });

  context("지시에서 떠난 선이 있는 경우", () => {
    it("같은 작업의 단계 선과 섞지 않고, 작업마다 따로 묶는다", () => {
      const bundles = bundleLinks([
        link("1", { ...LIST, lane: null }),
        link("2", LIST),
        link("3", { ...CART, lane: null }),
        link("4", { ...LIST, lane: null }),
      ]);

      expect(bundles.map(({ work, lane, line }) => [work, lane, line])).toEqual(
        [
          ["list", null, "M0 0H1M0 0H4"],
          ["list", "design", "M0 0H2"],
          ["cart", null, "M0 0H3"],
        ],
      );
    });
  });

  context("화살촉이 없는 선이 있는 경우", () => {
    it("그 선의 화살촉만 빼고, 묶음에 하나도 없으면 null이다", () => {
      const bundles = bundleLinks([
        link("1", { ...LIST, arrow: null }),
        link("2", LIST),
        link("3", { ...CART, arrow: null }),
      ]);

      expect(bundles.map(({ line, arrow }) => [line, arrow])).toEqual([
        ["M0 0H1M0 0H2", "M2 0z"],
        ["M0 0H3", null],
      ]);
    });
  });
});
