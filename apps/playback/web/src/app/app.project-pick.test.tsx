import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { dayHandlers } from "@/entities/day/api/day.msw.ts";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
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
  holdLists,
  LIST_FILE,
  menuNames,
  notifyListChanged,
  OPEN,
  pickOf,
  serve,
} from "./test/project-pick.ts";

const GONE_NOTE = "뺐어요. 기록이 없어 다시 추가할 수 없어요.";

const dialog = () => screen.getByRole("dialog", { name: OPEN });
const inDialog = () => within(dialog());
const openPicker = async () => {
  await openAt(SHOP);
  await findScreen("sample-shop");
  await press(OPEN);
  await screen.findByRole("dialog", { name: OPEN });
  await inDialog().findByRole("radio", { name: /^추가함 \d+$/ });
};
const button = (name: string) => inDialog().getByRole("button", { name });
const findButton = (name: string) => inDialog().findByRole("button", { name });
const radio = (name: RegExp) => inDialog().getByRole("radio", { name });
const radioTexts = () =>
  inDialog()
    .getAllByRole("radio")
    .map(({ textContent }) => textContent.replaceAll(/\s+/g, " ").trim());
const rows = () =>
  inDialog()
    .queryAllByRole("row")
    .filter((row) => within(row).queryByRole("status") !== null);
const rowNames = () =>
  rows().map(
    (row) =>
      within(row)
        .getAllByRole("button")
        .map((found) => found.getAttribute("aria-label") ?? "")
        .at(-1)
        ?.split(" ")[0],
  );
const rowOf = (name: string) => {
  const row = rows().find(({ textContent }) => textContent.includes(name));
  if (!row) throw new Error(`${name}의 줄이 없다`);

  return row;
};
const search = (text: string) =>
  userEvent.type(
    inDialog().getByRole("textbox", { name: "이름이나 폴더로 찾기" }),
    text,
  );

prepareApp();

describe("프로젝트를 추가하는 창", () => {
  beforeEach(() => {
    serve();
  });

  it("추가하지 않은 것을 기록이 늦은 것부터 보이고, 모르는 세션의 수를 쓴다", async () => {
    serve({
      projects: [
        pickOf("sample-shop", { isAdded: true }),
        pickOf("early", { lastDay: "2026-11-02" }),
        pickOf("late", {
          lastDay: "2026-11-25",
          folder: "~/play/late",
          sessions: 48,
          short: "LT",
        }),
      ],
    });
    await openPicker();

    expect(rowNames()).toEqual(["late", "early"]);
    expect(
      inDialog().getByRole("radio", { name: /^추가 안 함/, checked: true }),
    ).toBeDefined();
    expect(radioTexts()).toEqual(["추가 안 함 2", "추가함 1"]);
    for (const text of ["LT", "~/play/late", "48", "11월 25일"]) {
      expect(within(rowOf("late")).getByText(text)).toBeDefined();
    }
    expect(
      inDialog().getByText(
        "세션 12개는 폴더가 지워져 어느 프로젝트의 것인지 몰라요.",
      ),
    ).toBeDefined();
  });

  context("창을 닫은 경우", () => {
    it("초점이 연 단추로 돌아간다", async () => {
      await openPicker();
      await press("프로젝트 추가 닫기");

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: OPEN }),
      );
    });
  });

  context("이름이나 폴더로 찾은 경우", () => {
    it("맞는 것만 남기고 두 단추의 수도 바꾸고, 맞는 것이 없으면 없다고 쓴다", async () => {
      await openPicker();
      await search("RECIPE");
      expect(rowNames()).toEqual(["sample-recipe"]);
      expect(radioTexts()).toEqual(["추가 안 함 1", "추가함 0"]);

      await userEvent.clear(inDialog().getByRole("textbox"));
      await search("~/work");
      expect(rowNames()).toEqual(["sample-old"]);
      expect(radioTexts()).toEqual(["추가 안 함 1", "추가함 2"]);

      await search("-nobody");
      expect(rowNames()).toEqual([]);
      expect(inDialog().getByText("찾는 프로젝트가 없어요")).toBeDefined();
    });
  });

  context("하나를 추가한 경우", () => {
    it("메뉴에 보이고, 줄은 자리를 지키며 빼는 단추에 초점이 있다", async () => {
      const state = serve();
      await openPicker();
      expect(rowNames()).toEqual(["sample-recipe", "sample-old"]);
      await userEvent.click(button("sample-recipe 추가"));
      const added = await findButton("sample-recipe 빼기");

      expect(state.sent).toEqual([{ add: ["sample-recipe"], remove: [] }]);
      await waitFor(() => {
        expect(menuNames()).toContain("sample-recipe");
      });
      expect(rowNames()).toEqual(["sample-recipe", "sample-old"]);
      expect(radioTexts()).toEqual(["추가 안 함 1", "추가함 3"]);
      expect(
        within(rowOf("sample-recipe")).getByRole("status").textContent,
      ).toBe("메뉴에 추가했어요.");
      expect(document.activeElement).toBe(added);

      await userEvent.click(radio(/^추가함/));
      expect(rowNames()).toContain("sample-recipe");
      await userEvent.click(radio(/^추가 안 함/));
      expect(rowNames()).toEqual(["sample-old"]);
    });
  });

  context("추가한 것을 뺀 경우", () => {
    it("메뉴에서 사라지고 그 줄에 기록이 그대로 있다는 글과 되돌리는 단추가 보이며, 누르면 다시 추가한다", async () => {
      const state = serve();
      await openPicker();
      await userEvent.click(radio(/^추가함/));
      await userEvent.click(button("sample-notes 빼기"));
      const undo = await findButton("sample-notes 빼기 되돌리기");

      await waitFor(() => {
        expect(menuNames()).toEqual(["sample-shop"]);
      });
      expect(
        within(rowOf("sample-notes")).getByRole("status").textContent,
      ).toBe("뺐어요. 기록은 그대로 있어요.");
      expect(undo.textContent).toBe("되돌리기");
      expect(radioTexts()).toEqual(["추가 안 함 3", "추가함 1"]);
      expect(document.activeElement).toBe(undo);

      await userEvent.click(undo);
      expect(document.activeElement).toBe(
        await findButton("sample-notes 빼기"),
      );
      expect(state.sent).toEqual([
        { add: [], remove: ["sample-notes"] },
        { add: ["sample-notes"], remove: [] },
      ]);
      expect(menuNames()).toContain("sample-notes");
    });
  });

  context("보던 프로젝트를 뺀 경우", () => {
    it("창은 그대로다", async () => {
      await openPicker();
      await userEvent.click(radio(/^추가함/));
      await userEvent.click(button("sample-shop 빼기"));

      expect(await findButton("sample-shop 빼기 되돌리기")).toBeDefined();
      expect(rowNames()).toHaveLength(2);
    });
  });

  context("저장의 답이 아직 안 온 경우", () => {
    it("같은 단추를 또 눌러도 한 번만 보내고 초점을 지키며, 다른 줄은 누를 수 있다", async () => {
      const state = serve();
      const { promise, resolve } = Promise.withResolvers<void>();
      state.held = promise;
      await openPicker();
      const target = button("sample-recipe 추가");
      await userEvent.click(target);
      await userEvent.click(target);

      expect(
        await within(rowOf("sample-recipe")).findByText("저장하는 중"),
      ).toBeDefined();
      expect(document.activeElement).toBe(target);
      expect(target.getAttribute("aria-disabled")).toBe("true");

      state.held = Promise.resolve();
      await userEvent.click(button("sample-old 추가"));
      await findButton("sample-old 빼기");
      expect(state.sent.map(({ add }) => add)).toEqual([
        ["sample-recipe"],
        ["sample-old"],
      ]);

      resolve();
      expect(await findButton("sample-recipe 빼기")).toBeDefined();
    });
  });

  context("저장은 됐고 목록의 답이 아직 안 온 경우", () => {
    it("줄과 수와 메뉴가 먼저 바뀌고, 같은 줄을 바로 다시 누를 수 있다", async () => {
      const state = serve();
      await openPicker();
      const release = holdLists(state);
      await userEvent.click(button("sample-recipe 추가"));
      const remove = await findButton("sample-recipe 빼기");

      expect(menuNames()).toEqual([
        "sample-shop",
        "sample-notes",
        "sample-recipe",
      ]);
      expect(radioTexts()).toEqual(["추가 안 함 1", "추가함 3"]);
      expect(
        within(rowOf("sample-recipe")).getByRole("status").textContent,
      ).toBe("메뉴에 추가했어요.");
      expect(remove.getAttribute("aria-disabled")).not.toBe("true");

      await userEvent.click(remove);
      await findButton("sample-recipe 빼기 되돌리기");
      expect(menuNames()).toEqual(["sample-shop", "sample-notes"]);
      expect(radioTexts()).toEqual(["추가 안 함 2", "추가함 2"]);

      await release();
      expect(button("sample-recipe 빼기 되돌리기")).toBeDefined();
      expect(menuNames()).toEqual(["sample-shop", "sample-notes"]);
    });

    it("새로 생긴 메뉴를 누르면 받는 중의 본문을 보이고, 목록이 오면 화면을 연다", async () => {
      server.use(serveEmptyDay("sample-recipe", LAST_DAY));
      const state = serve({
        projects: [
          pickOf("sample-shop", { isAdded: true, lastDay: LAST_DAY }),
          pickOf("sample-recipe", { lastDay: LAST_DAY }),
        ],
      });
      await openPicker();
      const release = holdLists(state);
      await userEvent.click(button("sample-recipe 추가"));
      await findButton("sample-recipe 빼기");
      await press("프로젝트 추가 닫기");
      await userEvent.click(
        screen.getByRole("link", { name: /sample-recipe/ }),
      );
      await waitFor(() => {
        expect(window.location.pathname).toBe("/p/sample-recipe/timeline");
      });

      expect(screen.queryByText("추가하지 않은 프로젝트예요")).toBeNull();
      expect(menuNames()).toEqual(["sample-shop", "sample-recipe"]);

      await release();
      expect(await findScreen("sample-recipe")).toBeDefined();
      expect(tabs()).toContain("타임라인");
    });
  });

  context("저장하기 전에 부른 목록의 답이 늦게 온 경우", () => {
    it("줄과 수와 메뉴를 되돌리지 않는다", async () => {
      const state = serve();
      await openPicker();
      const releaseOld = holdLists(state);
      await notifyListChanged();
      const releaseNew = holdLists(state);
      await userEvent.click(button("sample-recipe 추가"));
      await findButton("sample-recipe 빼기");
      await releaseOld();

      expect(button("sample-recipe 빼기")).toBeDefined();
      expect(radioTexts()).toEqual(["추가 안 함 1", "추가함 3"]);
      expect(menuNames()).toContain("sample-recipe");
      await releaseNew();
      expect(menuNames()).toContain("sample-recipe");
    });
  });

  context("추가한 뒤 다른 탭에서 그것을 뺀 경우", () => {
    it("줄과 메뉴가 서버의 목록을 따른다", async () => {
      const state = serve();
      await openPicker();
      await userEvent.click(button("sample-recipe 추가"));
      await findButton("sample-recipe 빼기");
      await waitFor(() => {
        expect(menuNames()).toContain("sample-recipe");
      });
      state.projects = state.projects.map((project) =>
        project.key === "sample-recipe"
          ? { ...project, isAdded: false }
          : project,
      );
      await notifyListChanged();

      expect(await findButton("sample-recipe 추가")).toBeDefined();
      expect(
        within(rowOf("sample-recipe")).getByRole("status").textContent,
      ).toBe("");
      await waitFor(() => {
        expect(menuNames()).not.toContain("sample-recipe");
      });
    });
  });

  context("저장은 됐고 목록을 다시 받다 실패한 경우", () => {
    it("바꾼 줄과 메뉴를 그대로 둔다", async () => {
      await openPicker();
      const failed = ["/api/projects", "/api/projects/found"].map((path) =>
        http.get(path, () =>
          HttpResponse.json({ error: "unreadable" }, { status: 500 }),
        ),
      );
      server.use(...failed);
      await userEvent.click(button("sample-recipe 추가"));

      expect(await findButton("sample-recipe 빼기")).toBeDefined();
      expect(
        await screen.findByText(
          "프로젝트 목록을 다시 받지 못했어요. 앞의 목록이에요.",
        ),
      ).toBeDefined();
      expect(button("sample-recipe 빼기")).toBeDefined();
      expect(menuNames()).toContain("sample-recipe");
    });
  });

  context("저장이 실패한 경우", () => {
    it("그 줄에 까닭과 파일의 자리를 보이고, 같은 단추를 다시 누를 수 있다", async () => {
      const state = serve();
      state.refusal = "projects-unsaved";
      await openPicker();
      await userEvent.click(button("sample-recipe 추가"));
      const alert = await inDialog().findByRole("alert");

      expect(alert.textContent).toContain("저장하지 못했어요.");
      expect(alert.textContent).toContain(
        `이 파일에 쓸 수 없어요: ${LIST_FILE}`,
      );
      expect(rowNames()).toEqual(["sample-recipe", "sample-old"]);
      expect(menuNames()).not.toContain("sample-recipe");
      expect(document.activeElement).toBe(button("sample-recipe 추가"));

      state.refusal = null;
      await userEvent.click(button("sample-recipe 추가"));
      expect(await findButton("sample-recipe 빼기")).toBeDefined();
      expect(inDialog().queryByRole("alert")).toBeNull();
    });

    it("답이 오기 전에 찾는 글과 보일 것을 바꿔도 그 줄을 남긴다", async () => {
      const state = serve();
      const { promise, resolve } = Promise.withResolvers<void>();
      state.held = promise;
      state.refusal = "projects-unsaved";
      await openPicker();
      await userEvent.click(button("sample-recipe 추가"));
      await search("old");
      expect(button("sample-recipe 추가")).toBeDefined();
      await userEvent.click(radio(/^추가함/));
      resolve();

      expect(
        within(rowOf("sample-recipe")).getByRole("button", {
          name: "sample-recipe 추가",
        }),
      ).toBeDefined();
      expect((await inDialog().findByRole("alert")).textContent).toContain(
        "저장하지 못했어요.",
      );
    });
  });

  context("추가한 프로젝트의 기록이 없어진 경우", () => {
    it("날 자리에 「기록 없음」을 쓰고 맨 끝에 두며, 뺄 수 있다", async () => {
      serve({
        projects: [
          pickOf("gone", { isAdded: true, lastDay: null, sessions: 0 }),
          pickOf("sample-shop", { isAdded: true }),
        ],
      });
      await openPicker();
      await userEvent.click(radio(/^추가함/));

      expect(rowNames()).toEqual(["sample-shop", "gone"]);
      expect(within(rowOf("gone")).getByText("기록 없음")).toBeDefined();
      await userEvent.click(button("gone 빼기"));
      await waitFor(() => {
        expect(within(rowOf("gone")).getByRole("status").textContent).toBe(
          GONE_NOTE,
        );
      });
      expect(within(rowOf("gone")).queryByRole("button")).toBeNull();
      expect(dialog().contains(document.activeElement)).toBe(true);
    });

    it("빼는 사이에 기록이 없어졌으면 목록을 다시 받은 뒤 되돌리는 단추를 없앤다", async () => {
      const state = serve();
      await openPicker();
      await userEvent.click(radio(/^추가함/));
      const release = holdLists(state);
      await userEvent.click(button("sample-notes 빼기"));
      await findButton("sample-notes 빼기 되돌리기");
      state.projects = state.projects.filter(
        ({ key }) => key !== "sample-notes",
      );
      await release();
      await notifyListChanged();

      await waitFor(() => {
        expect(
          within(rowOf("sample-notes")).getByRole("status").textContent,
        ).toBe(GONE_NOTE);
      });
      expect(within(rowOf("sample-notes")).queryByRole("button")).toBeNull();
      expect(dialog().contains(document.activeElement)).toBe(true);
    });
  });

  context("찾은 것을 모두 추가했고 모르는 세션이 없는 경우", () => {
    it("모두 추가했다고 쓰고 모르는 세션의 글은 보이지 않는다", async () => {
      serve({
        projects: [pickOf("sample-shop", { isAdded: true })],
        unknownSessions: 0,
      });
      await openAt(SHOP);
      await findScreen("sample-shop");
      await press(OPEN);

      expect(
        await screen.findByText("찾은 프로젝트를 모두 추가했어요"),
      ).toBeDefined();
      expect(radioTexts()).toEqual(["추가 안 함 0", "추가함 1"]);
      expect(screen.queryByText(/어느 프로젝트의 것인지/)).toBeNull();
    });
  });

  context("찾은 목록을 받지 못한 경우", () => {
    it("창 안에서 까닭을 보이고, 다시 시도하면 목록을 보인다", async () => {
      server.use(dayHandlers.failedFound());
      await openAt(SHOP);
      await findScreen("sample-shop");
      await press(OPEN);

      expect(await screen.findByText("프로젝트를 찾지 못했어요")).toBeDefined();
      expect(inDialog().queryAllByRole("radio")).toEqual([]);
      await press("다시 시도");
      expect(await findButton("sample-recipe 추가")).toBeDefined();
    });
  });

  context("키로 줄의 단추에 간 경우", () => {
    it("무엇을 하는지 풍선으로 말하고, 누르면 새 단추의 풍선으로 바뀐다", async () => {
      await openPicker();
      await userEvent.tab();
      await userEvent.tab();
      expect(document.activeElement).toBe(button("sample-recipe 추가"));
      expect((await screen.findByRole("tooltip")).textContent).toBe(
        "메뉴에 추가",
      );

      await userEvent.keyboard("{Enter}");
      await findButton("sample-recipe 빼기");
      await waitFor(() => {
        expect(
          screen
            .queryAllByRole("tooltip")
            .map(({ textContent }) => textContent),
        ).not.toContain("메뉴에 추가");
      });
    });
  });
});

describe("옆 메뉴의 프로젝트", () => {
  context("이름이 같은 프로젝트를 둘 추가한 경우", () => {
    it("윗폴더의 이름을 붙이고, 이름이 하나뿐인 것에는 붙이지 않는다", async () => {
      const same = { name: "twin", isAdded: true };
      serve({
        projects: [
          pickOf("sample-shop", { isAdded: true }),
          pickOf("twin-a", { ...same, folder: "~/play/twin" }),
          pickOf("twin-b", { ...same, folder: "~/work/twin" }),
        ],
      });
      await openAt(SHOP);
      await findScreen("sample-shop");
      await press("메뉴 넓히기");
      const textOf = (key: string) =>
        document
          .querySelector(`nav a[href^="/p/${key}/"]`)
          ?.textContent.replaceAll(/\s/g, "");

      await waitFor(() => {
        expect(["twin-a", "twin-b", "sample-shop"].map(textOf)).toEqual([
          "twinplay",
          "twinwork",
          "sample-shop",
        ]);
      });
    });
  });
});
