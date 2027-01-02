import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { projectPickHandlers } from "@/features/project-pick/api/project-pick.msw.ts";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import {
  findScreen,
  LAST_DAY,
  openAt,
  prepareApp,
  press,
  serveEmptyDay,
  SHOP,
  tabs,
} from "./test/open-app.tsx";
import {
  findPicker,
  LIST_FILE,
  menuNames,
  OPEN,
  pickOf,
  serve,
} from "./test/project-pick.ts";

const RECIPE = "/p/sample-recipe/timeline";
const TITLE = "추가하지 않은 프로젝트예요";
const ADD = "sample-recipe 추가";
const CHOOSE = "다른 프로젝트 고르기";
const SHOP_PICK = pickOf("sample-shop", { isAdded: true, lastDay: LAST_DAY });
const RECIPE_PICK = pickOf("sample-recipe", { lastDay: LAST_DAY });

const openRecipe = async () => {
  await openAt(RECIPE);
  await screen.findByRole("heading", { name: TITLE });
};
const waitForOpened = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("heading", { name: TITLE })).toBeNull();
    expect(tabs()).toContain("타임라인");
  });
  expect(window.location.pathname).toBe(RECIPE);
};
const waitForMainFocus = () =>
  waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });

prepareApp();

beforeEach(() => {
  server.use(serveEmptyDay("sample-recipe", LAST_DAY));
});

describe("추가하지 않은 프로젝트의 주소", () => {
  it.each([["timeline"], ["works"], ["devices"]])(
    "기록이 그대로 있다고 알리고, 탭 없이 그 이름과 추가한 메뉴를 보인다: %s",
    async (page) => {
      serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      await openAt(`/p/sample-recipe/${page}`);

      expect(await screen.findByRole("heading", { name: TITLE })).toBeDefined();
      expect(
        screen.getByText(
          "sample-recipe의 기록은 그대로 있어요. 추가하면 이 화면이 열려요.",
        ),
      ).toBeDefined();
      expect(await findScreen("sample-recipe")).toBeDefined();
      expect(screen.queryByRole("navigation", { name: "화면" })).toBeNull();
      expect(menuNames()).toEqual(["sample-shop"]);
      expect(window.location.pathname).toBe(`/p/sample-recipe/${page}`);
    },
  );

  context("추가한 경우", () => {
    it("주소를 쌓지 않고 같은 주소의 화면을 열고 초점을 본문에 둔다", async () => {
      const state = serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      await openRecipe();
      const { length } = window.history;
      await press(ADD);
      await waitForOpened();

      expect(state.sent).toEqual([{ add: ["sample-recipe"], remove: [] }]);
      expect(window.history.length).toBe(length);
      await waitForMainFocus();
    });
  });

  context("저장이 실패한 경우", () => {
    it("까닭을 보이고 다시 누를 수 있다", async () => {
      serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      server.use(projectPickHandlers.unsaved());
      await openRecipe();
      await press(ADD);
      const { textContent } = await screen.findByRole("alert");
      expect(textContent).toContain("저장하지 못했어요.");
      expect(textContent).toContain(`이 파일에 쓸 수 없어요: ${LIST_FILE}`);

      await press(ADD);
      await waitForOpened();
    });
  });

  context("추가한 프로젝트가 하나도 없는 경우", () => {
    it("처음 고르는 화면이 아니라 이 안내를 보인다", async () => {
      serve({ projects: [RECIPE_PICK] });
      await openRecipe();

      expect(
        screen.queryByRole("heading", { name: "볼 프로젝트 고르기" }),
      ).toBeNull();
    });
  });

  context("「다른 프로젝트 고르기」를 누른 경우", () => {
    it("고르는 창을 열고, 닫으면 초점이 그 단추로 돌아간다", async () => {
      serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      await openRecipe();
      await press(CHOOSE);
      await findPicker();
      await press("프로젝트 추가 닫기");

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: CHOOSE }),
      );
    });

    it("창에서 이 프로젝트를 추가하고 닫으면 화면이 열려 있고 초점은 본문에 있다", async () => {
      serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      await openRecipe();
      await press(CHOOSE);
      const picker = await findPicker();
      await userEvent.click(picker.getByRole("button", { name: ADD }));
      await picker.findByRole("button", { name: "sample-recipe 빼기" });
      await waitFor(() => {
        expect(menuNames()).toContain("sample-recipe");
      });
      await press("프로젝트 추가 닫기");

      await waitForOpened();
      await waitForMainFocus();
    });
  });

  context("다른 탭에서 추가한 경우", () => {
    it("그 화면이 열린다", async () => {
      const state = serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      await openRecipe();
      await waitFor(() => {
        expect(FakeEventSource.live).toHaveLength(1);
      });
      state.projects = [SHOP_PICK, { ...RECIPE_PICK, isAdded: true }];
      act(() =>
        FakeEventSource.live[0]?.send(
          JSON.stringify({ projects: [], listChanged: true }),
        ),
      );

      await waitForOpened();
    });
  });
});

describe("프로젝트를 보던 화면의 창", () => {
  context("보던 프로젝트를 뺀 경우", () => {
    it("뒤의 본문만 안내로 바뀌고, 창을 닫으면 초점이 연 단추로 돌아간다", async () => {
      serve({
        projects: [SHOP_PICK, { ...RECIPE_PICK, isAdded: true }],
      });
      await openAt(SHOP);
      await findScreen("sample-shop");
      await press(OPEN);
      const picker = await findPicker();
      await userEvent.click(picker.getByRole("radio", { name: /^추가함/ }));
      await userEvent.click(
        picker.getByRole("button", { name: "sample-shop 빼기" }),
      );

      expect(
        await screen.findByRole("heading", { name: TITLE, hidden: true }),
      ).toBeDefined();
      expect(
        within(screen.getByRole("dialog", { name: OPEN })).getByRole("button", {
          name: "sample-shop 빼기 되돌리기",
        }),
      ).toBeDefined();
      await press("프로젝트 추가 닫기");
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: OPEN }),
      );
    });
  });
});
