import { describe, expect, test } from "bun:test";
import { nameProjects, placeSessions } from "./projects.ts";

type Placed = Parameters<typeof placeSessions>[0][number];

const SHOP = "/work/sample-shop";
const OTHER_SHOP = "/other/sample-shop";
const NOTES = "/work/notes";

const started = (session: string, over: Partial<Placed> = {}): Placed => ({
  session,
  folder: SHOP,
  clone: SHOP,
  mainRepos: [],
  test: false,
  ...over,
});

describe("프로젝트의 이름 짓기", () => {
  describe("폴더 이름이 모두 다른 경우", () => {
    test("이름과 약자를 짓고 색의 차례를 이름의 차례로 준다", () => {
      expect(nameProjects([SHOP, NOTES])).toEqual(
        new Map([
          [
            SHOP,
            {
              key: "sample-shop",
              name: "sample-shop",
              short: "SS",
              colorIndex: 1,
            },
          ],
          [NOTES, { key: "notes", name: "notes", short: "NO", colorIndex: 0 }],
        ]),
      );
    });
  });

  describe("폴더 이름이 같은 본 클론이 둘인 경우", () => {
    test("이름은 같게 두고 주소에 쓸 값과 색과 약자를 가른다", () => {
      const named = nameProjects([SHOP, OTHER_SHOP]);
      const projects = [...named.values()];

      expect(projects.map(({ name }) => name)).toEqual([
        "sample-shop",
        "sample-shop",
      ]);
      for (const { key } of projects) {
        expect(key).toMatch(/^sample-shop~[0-9a-f]{6}$/);
      }
      expect(new Set(projects.map(({ key }) => key)).size).toBe(2);
      expect(new Set(projects.map(({ short }) => short)).size).toBe(2);
      expect(new Set(projects.map(({ colorIndex }) => colorIndex)).size).toBe(
        2,
      );
    });

    test("받은 차례가 달라도 같은 값을 준다", () => {
      const named = nameProjects([SHOP, OTHER_SHOP]);
      const reversed = nameProjects([OTHER_SHOP, SHOP]);

      expect(reversed.get(SHOP)).toEqual(named.get(SHOP));
      expect(reversed.get(OTHER_SHOP)).toEqual(named.get(OTHER_SHOP));
    });
  });

  describe("약자가 겹치는 경우", () => {
    test("이름의 차례로 뒤의 것에 그 이름의 다른 글자를 쓴다", () => {
      const named = nameProjects([
        "/work/sample_store",
        "/work/sample.set",
        SHOP,
      ]);

      expect(named.get(SHOP)?.short).toBe("SS");
      expect(named.get("/work/sample.set")?.short).toBe("SA");
      expect(named.get("/work/sample_store")?.short).toBe("SM");
    });
  });
});

describe("세션을 프로젝트에 놓기", () => {
  describe("본 클론을 찾은 경우", () => {
    test("훅 기록의 이름이 달라도 찾은 본 클론에 놓는다", () => {
      const placed = placeSessions([
        started("sess-0001", { folder: "/work/cart", mainRepos: ["notes"] }),
        started("sess-0002", { folder: NOTES, clone: NOTES }),
      ]);

      expect(placed).toEqual(
        new Map([
          ["sess-0001", SHOP],
          ["sess-0002", NOTES],
        ]),
      );
    });
  });

  describe("지워진 워크트리라 본 클론을 못 찾은 경우", () => {
    const gone = started("sess-gone", {
      folder: "/work/sample-shop-cart",
      clone: null,
      mainRepos: ["sample-shop"],
    });

    test("훅 기록에 적힌 이름의 본 클론이 하나면 거기에 놓는다", () => {
      const placed = placeSessions([
        started("sess-0001"),
        started("sess-0002"),
        gone,
      ]);

      expect(placed.get("sess-gone")).toBe(SHOP);
    });

    test("그 이름의 본 클론이 둘이거나 없으면 그 폴더를 따로 둔다", () => {
      const both = placeSessions([
        started("sess-0001"),
        started("sess-0002", { folder: OTHER_SHOP, clone: OTHER_SHOP }),
        gone,
      ]);

      expect(both.get("sess-gone")).toBe("/work/sample-shop-cart");
      expect(placeSessions([gone]).get("sess-gone")).toBe(
        "/work/sample-shop-cart",
      );
    });

    test("훅 기록에 이름이 둘 적혔거나 하나도 없으면 그 폴더를 따로 둔다", () => {
      const others = [
        started("sess-0001"),
        started("sess-0002", { folder: NOTES, clone: NOTES }),
      ];

      for (const mainRepos of [["sample-shop", "notes"], []]) {
        const placed = placeSessions([...others, { ...gone, mainRepos }]);

        expect(placed.get("sess-gone")).toBe("/work/sample-shop-cart");
      }
    });
  });

  describe("임시 폴더에서 시작한 시험 세션인 경우", () => {
    test("어느 프로젝트에도 놓지 않는다", () => {
      const placed = placeSessions([
        started("sess-0001"),
        started("sess-test", { folder: "/tmp/sample", test: true }),
      ]);

      expect([...placed.keys()]).toEqual(["sess-0001"]);
    });
  });
});
