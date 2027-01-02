import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { nameProjects, placeSessions } from "./projects.ts";

type Placed = Parameters<typeof placeSessions>[0][number];

const SHOP = "/work/sample-shop";
const OTHER_SHOP = "/other/sample-shop";
const NOTES = "/work/notes";
const HOME = "/home/sample-shop";

const started = (session: string, over: Partial<Placed> = {}): Placed => ({
  session,
  folder: SHOP,
  folderExists: true,
  clone: SHOP,
  mainRepos: [],
  test: false,
  ...over,
});

describe("프로젝트의 이름 짓기", () => {
  context("폴더 이름이 모두 다른 경우", () => {
    it("이름과 약자를 짓고 색의 차례를 이름의 차례로 준다", () => {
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

  context("폴더 이름이 같은 본 클론이 둘인 경우", () => {
    it("이름은 같게 두고 주소에 쓸 값과 색과 약자를 가른다", () => {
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

    it("받은 차례가 달라도 같은 값을 준다", () => {
      const named = nameProjects([SHOP, OTHER_SHOP]);
      const reversed = nameProjects([OTHER_SHOP, SHOP]);

      expect(reversed.get(SHOP)).toEqual(named.get(SHOP));
      expect(reversed.get(OTHER_SHOP)).toEqual(named.get(OTHER_SHOP));
    });
  });

  context("기록이 없는 본 클론이 같이 오는 경우", () => {
    it("이름이 겹쳐도 기록이 있는 쪽은 그대로 두고 없는 쪽이 비켜 간다", () => {
      const alone = nameProjects([SHOP, NOTES]);
      const named = nameProjects([SHOP, NOTES], [OTHER_SHOP]);

      expect(named.get(SHOP)).toEqual(alone.get(SHOP));
      expect(named.get(NOTES)).toEqual(alone.get(NOTES));
      expect(named.get(OTHER_SHOP)?.name).toBe("sample-shop");
      expect(named.get(OTHER_SHOP)?.key).toMatch(/^sample-shop~[0-9a-f]{6}$/);
      expect(named.get(OTHER_SHOP)?.short).not.toBe(named.get(SHOP)?.short);
      expect(named.size).toBe(3);
    });

    it("기록이 없는 것끼리 이름이 같아도 주소에 쓸 값이 다르다", () => {
      const named = nameProjects([NOTES], [SHOP, OTHER_SHOP]);

      expect(new Set([...named.values()].map(({ key }) => key)).size).toBe(3);
    });
  });

  context("약자가 겹치는 경우", () => {
    it("이름의 차례로 뒤의 것에 그 이름의 다른 글자를 쓴다", () => {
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
  const goneIn = (folder: string, over: Partial<Placed> = {}) =>
    started("sess-gone", { folder, folderExists: false, clone: null, ...over });
  const others = [
    started("sess-0001"),
    started("sess-0002", { folder: NOTES, clone: NOTES }),
  ];
  const placeOf = (session: Placed, rest = others) =>
    placeSessions([...rest, session], HOME).get("sess-gone");

  context("본 클론을 찾은 경우", () => {
    it("훅 기록의 이름이 달라도 찾은 본 클론에 놓는다", () => {
      const placed = placeSessions(
        [
          started("sess-0001", { folder: "/work/cart", mainRepos: ["notes"] }),
          started("sess-0002", { folder: NOTES, clone: NOTES }),
        ],
        HOME,
      );

      expect(placed).toEqual(
        new Map([
          ["sess-0001", { project: SHOP, guessed: false }],
          ["sess-0002", { project: NOTES, guessed: false }],
        ]),
      );
    });
  });

  context("폴더가 남아 있는데 본 클론이 없는 경우", () => {
    it("이름이 본 클론과 비슷해도 그 폴더를 따로 둔다", () => {
      const folder = "/work/sample-shop-memo";

      expect(placeOf(goneIn(folder, { folderExists: true }))).toEqual({
        project: folder,
        guessed: false,
      });
    });
  });

  context("폴더가 지워진 경우", () => {
    it("훅 기록에 적힌 이름의 본 클론이 하나면 폴더 이름보다 그것을 먼저 쓴다", () => {
      expect(
        placeOf(goneIn("/work/sample-shop-cart", { mainRepos: ["notes"] })),
      ).toEqual({ project: NOTES, guessed: false });
    });

    it.each([
      [
        "맨 끝 이름이 본 클론 이름과 줄표로 시작한다",
        "/home/sample-shop/old/sample-shop-cart",
      ],
      ["맨 끝 이름이 본 클론 이름과 같다", "/home/sample-shop/old/sample-shop"],
      [
        "윗폴더의 이름이 본 클론 이름과 같다",
        "/home/sample-shop/trees/sample-shop/cart",
      ],
      [
        "윗폴더의 이름이 본 클론 이름과 줄표로 시작한다",
        "/home/sample-shop/old/sample-shop-cart/web",
      ],
    ])("%s: 그 본 클론으로 짐작한다", (_, folder) => {
      expect(placeOf(goneIn(folder))).toEqual({ project: SHOP, guessed: true });
    });

    it("맞는 본 클론이 둘이면 이름이 긴 것을 쓴다", () => {
      const tools = "/work/sample-shop-tools";
      const rest = [
        ...others,
        started("sess-0003", { folder: tools, clone: tools }),
      ];

      expect(
        placeOf(goneIn("/home/sample-shop/old/sample-shop-tools-cart"), rest),
      ).toEqual({
        project: tools,
        guessed: true,
      });
    });

    it("맞는 이름이 경로에 둘이면 끝에 가까운 것을 쓴다", () => {
      expect(
        placeOf(goneIn("/home/sample-shop/trees/sample-shop/notes-cart")),
      ).toEqual({
        project: NOTES,
        guessed: true,
      });
    });

    it.each([
      ["이름의 가운데에만 있다", "/home/sample-shop/old/my-sample-shop"],
      ["줄표 없이 이어진다", "/home/sample-shop/old/sample-shopping"],
      ["홈 폴더의 이름만 본 클론과 같다", "/home/sample-shop/old/cart"],
    ])("%s: 놓을 프로젝트를 모른다", (_, folder) => {
      expect(placeOf(goneIn(folder))).toBeNull();
    });

    it("이름이 같은 본 클론이 둘이면 놓을 프로젝트를 모른다", () => {
      const rest = [
        ...others,
        started("sess-0003", { folder: OTHER_SHOP, clone: OTHER_SHOP }),
      ];

      expect(
        placeOf(
          goneIn("/home/sample-shop/old/sample-shop-cart", {
            mainRepos: ["sample-shop"],
          }),
          rest,
        ),
      ).toBeNull();
    });
  });

  context("임시 폴더에서 시작한 시험 세션인 경우", () => {
    it("어느 프로젝트에도 놓지 않고, 모르는 세션으로도 두지 않는다", () => {
      const placed = placeSessions(
        [
          started("sess-0001"),
          started("sess-test", { folder: "/tmp/sample", test: true }),
        ],
        HOME,
      );

      expect([...placed.keys()]).toEqual(["sess-0001"]);
    });
  });
});
