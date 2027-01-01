import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { HOOK_ROW } from "@/shared/test/rule-samples.ts";
import {
  findScreen,
  LAST_DAY,
  openAt,
  prepareApp,
  press,
  SHOP,
} from "./test/open-app.tsx";

const HARNESS = "/devices";
const WIDEN = "메뉴 넓히기";
const SHRINK = "메뉴 줄이기";
const NO_JUDGMENTS = { none: "no-record" } as const;
const RULES: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: "2026-11-05T00:00:00.000Z", violations: null },
  nextCounts: [{ next: "success", blocked: 6 }],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
  rows: [HOOK_ROW],
  judgments: { must: NO_JUDGMENTS, recommended: NO_JUDGMENTS },
  measured: {
    from: "2026-11-05T00:00:00.000Z",
    to: "2026-12-01T01:00:00.000Z",
    readAt: "2026-12-01T01:01:00.000Z",
  },
};

let isWide = false;
const onResizes = new Set<() => void>();
const resizeTo = (next: "wide" | "narrow") => {
  act(() => {
    isWide = next === "wide";
    onResizes.forEach((notify) => notify());
  });
};

const findMenu = () => screen.findByRole("dialog", { name: "메뉴" });
const queryMenu = () => screen.queryByRole("dialog", { name: "메뉴" });
const openMenu = async () => {
  await press(WIDEN);

  return findMenu();
};
const waitForClosed = () =>
  waitFor(() => {
    expect(queryMenu()).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: WIDEN }),
    );
  });
const openShop = async () => {
  await openAt(SHOP);
  await findScreen("sample-shop");
};
const railTexts = () =>
  within(screen.getByRole("navigation", { name: "프로젝트" }))
    .getAllByRole("link")
    .map(({ textContent }) => textContent);

prepareApp();

describe("좁은 창의 옆 메뉴", () => {
  beforeEach(() => {
    isWide = false;
    document.documentElement.style.setProperty("--breakpoint-wide", "1000px");
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("width") && isWide,
      addEventListener: (_: string, notify: () => void) =>
        onResizes.add(notify),
      removeEventListener: (_: string, notify: () => void) =>
        onResizes.delete(notify),
    }));
    server.use(ruleHandlers.list(RULES));
  });

  afterEach(() => {
    localStorage.clear();
    onResizes.clear();
    document.documentElement.style.removeProperty("--breakpoint-wide");
  });

  describe("덮는 메뉴", () => {
    it("줄인 메뉴를 그대로 두고 이름이 있는 메뉴를 위에 연다", async () => {
      await openShop();
      const before = railTexts();
      const menu = await openMenu();

      expect(
        within(menu)
          .getAllByRole("link")
          .map(({ textContent }) => textContent),
      ).toContain("sample-shop");
      expect(document.activeElement).toBe(
        within(menu).getByRole("button", { name: SHRINK }),
      );
      await userEvent.keyboard("{Escape}");
      await waitForClosed();
      expect(railTexts()).toEqual(before);
    });

    it.each([
      ["줄이는 단추", () => press(SHRINK)],
      ["m", () => userEvent.keyboard("m")],
      ["Esc 한 번", () => userEvent.keyboard("{Escape}")],
      [
        "바깥 누르기",
        async () => {
          const outside = (await findMenu()).parentElement;
          if (!outside) throw new Error("메뉴의 바깥이 없다");
          await userEvent.setup({ pointerEventsCheck: 0 }).click(outside);
        },
      ],
    ])("닫고 초점을 넓히는 단추로 보낸다: %s", async (_, close) => {
      await openShop();
      await openMenu();
      await close();

      await waitForClosed();
      expect(window.location.pathname).toBe(SHOP);
    });

    context("m을 누르고 있는 경우", () => {
      it("열린 채로 있다", async () => {
        await openShop();
        await userEvent.keyboard("m");
        const menu = await findMenu();
        fireEvent.keyDown(within(menu).getByRole("button", { name: SHRINK }), {
          key: "m",
          code: "KeyM",
          repeat: true,
        });

        expect(queryMenu()).not.toBeNull();
      });
    });

    context("상세가 화면을 덮은 경우", () => {
      it("m이 메뉴를 열지 않는다", async () => {
        await openAt(`${HARNESS}?hook=${HOOK_ROW.id}`);
        await screen.findByRole("dialog", { name: "상세" });
        await userEvent.keyboard("m");

        expect(queryMenu()).toBeNull();
      });
    });

    context("글자 키를 끈 경우", () => {
      it("m으로는 닫히지 않는다", async () => {
        localStorage.setItem("playback:letter-keys", "off");
        await openShop();
        await openMenu();
        await userEvent.keyboard("m");

        expect(queryMenu()).not.toBeNull();
      });
    });
  });

  describe("덮은 메뉴에서 고르기", () => {
    it.each([
      ["sample-notes", "/p/sample-notes/timeline"],
      ["Harness", HARNESS],
    ])(
      "그 화면으로 가고 메뉴를 닫고 초점을 넓히는 단추로 보낸다: %s",
      async (name, path) => {
        await openShop();
        const menu = await openMenu();
        await userEvent.click(within(menu).getByRole("link", { name }));

        await findScreen(name);
        expect(window.location.pathname).toBe(path);
        await screen.findByRole("link", { name: "sample-shop" });
        await waitForClosed();
      },
    );

    it.each([
      [/^읽은 폴더/, "읽은 폴더 3개", "읽은 폴더 닫기"],
      ["도움말", "키 조작", "안내 닫기"],
    ])(
      "메뉴를 닫고 창을 열고, 창을 닫으면 초점을 넓히는 단추로 보낸다: %s",
      async (item, title, close) => {
        await openShop();
        await screen.findByRole("button", { name: "읽은 폴더 3개" });
        const menu = await openMenu();
        await userEvent.click(within(menu).getByRole("button", { name: item }));

        expect(
          await screen.findByRole("dialog", { name: title }),
        ).toBeDefined();
        expect(queryMenu()).toBeNull();
        await press(close);
        await waitForClosed();
      },
    );
  });

  describe("덮인 본문", () => {
    it("초점이 가지 않고 j가 듣지 않는다", async () => {
      await openAt(HARNESS);
      await screen.findByRole("table", { name: "훅" });
      const menu = await openMenu();
      const stops = within(menu).getAllByRole("link").length + 4;
      for (let count = 0; count < stops; count += 1) {
        await userEvent.tab();
        expect(menu.contains(document.activeElement)).toBe(true);
      }
      await userEvent.keyboard("j");
      expect(menu.contains(document.activeElement)).toBe(true);
    });

    context("메뉴를 닫은 경우", () => {
      it("j가 다시 듣는다", async () => {
        await openAt(HARNESS);
        const table = await screen.findByRole("table", { name: "훅" });
        await openMenu();
        await userEvent.keyboard("{Escape}");
        await waitForClosed();
        await userEvent.keyboard("j");

        expect(table.contains(document.activeElement)).toBe(true);
      });
    });
  });

  describe("넓힌 상태의 기억", () => {
    context("넓은 창에서 넓혀 두고 창을 줄였다가 다시 넓힌 경우", () => {
      it("줄인 채로 보이다가 넓힌 메뉴로 돌아온다", async () => {
        isWide = true;
        await openShop();
        await press(WIDEN);
        expect(railTexts()).toContain("sample-shop");

        resizeTo("narrow");
        expect(queryMenu()).toBeNull();
        expect(railTexts()).toContain("SS");
        expect(screen.getByRole("button", { name: WIDEN })).toBeDefined();

        resizeTo("wide");
        expect(railTexts()).toContain("sample-shop");
      });
    });

    context("좁은 창에서 덮어 연 채로 넓혔다가 다시 줄인 경우", () => {
      it("넓은 창에서는 줄인 메뉴이고, 덮는 메뉴가 다시 뜨지 않는다", async () => {
        await openShop();
        await openMenu();
        resizeTo("wide");
        expect(queryMenu()).toBeNull();
        expect(railTexts()).toContain("SS");

        resizeTo("narrow");
        expect(queryMenu()).toBeNull();
      });
    });

    context("넓은 창에서 넓혀 둔 것이 저장된 경우", () => {
      it("좁은 창은 줄인 채로 열고, 덮었다 닫아도 저장된 상태가 남는다", async () => {
        isWide = true;
        await openShop();
        await press(WIDEN);
        isWide = false;
        cleanup();
        await openShop();
        expect(queryMenu()).toBeNull();
        expect(railTexts()).toContain("SS");
        await openMenu();
        await press(SHRINK);
        await waitForClosed();

        resizeTo("wide");
        expect(railTexts()).toContain("sample-shop");
      });
    });
  });
});
