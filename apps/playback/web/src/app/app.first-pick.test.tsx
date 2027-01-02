import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { dayHandlers } from "@/entities/day/api/day.msw.ts";
import {
  dashboardHandlers,
  dashboardOf,
} from "@/entities/day/api/dashboard.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import { projectPickHandlers } from "@/features/project-pick/api/project-pick.msw.ts";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  findScreen,
  openAt,
  prepareApp,
  press,
  SHOP,
} from "./test/open-app.tsx";
import {
  findPicker,
  holdLists,
  LIST_FILE,
  menuNames,
  notifyListChanged,
  OPEN,
  pickOf,
  serve,
} from "./test/project-pick.ts";

const SHOP_PICK = pickOf("sample-shop", { lastDay: "2026-12-01" });
const NOTES_PICK = pickOf("sample-notes", {
  lastDay: "2026-11-28",
  sessions: 20,
});
const OLD_PICK = pickOf("sample-old", { lastDay: "2026-11-01" });
const DASHBOARD = "대시보드";
const TITLE = "볼 프로젝트 고르기";

const openFirst = async () => {
  await openAt("/");
  await screen.findByRole("heading", { name: TITLE });
};

prepareApp();

describe("추가한 프로젝트가 없는 화면", () => {
  it("최근 7일에 기록이 있는 것만 줄로 보이고, 한 번에 추가해 대시보드를 연다", async () => {
    const state = serve({ projects: [NOTES_PICK, OLD_PICK, SHOP_PICK] });
    await openFirst();

    expect(await findScreen(OPEN)).toBeDefined();
    expect(
      screen.getByText(
        "이 컴퓨터의 작업 기록에서 프로젝트 3개를 찾았어요. 추가한 것만 읽어요.",
      ),
    ).toBeDefined();
    const main = within(screen.getByRole("main"));
    expect(
      main.getByRole("columnheader", {
        name: "최근 7일에 기록이 있는 프로젝트",
      }),
    ).toBeDefined();
    for (const text of ["sample-notes", "~/work/sample-notes", "11월 28일"]) {
      expect(main.getByText(text)).toBeDefined();
    }
    expect(main.queryByText("sample-old")).toBeNull();
    expect(
      screen.getByRole("button", { name: "3개에서 고르기" }),
    ).toBeDefined();

    await press("2개 모두 추가");
    expect(await findScreen(DASHBOARD)).toBeDefined();
    expect(state.sent).toEqual([
      { add: ["sample-shop", "sample-notes"], remove: [] },
    ]);
    expect(menuNames().toSorted()).toEqual(["sample-notes", "sample-shop"]);
  });

  context("찾은 프로젝트의 답이 아직 안 온 경우", () => {
    it("고르는 자리의 뼈대를 보인다", async () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      serve({ projects: [SHOP_PICK] });
      server.use(dayHandlers.heldFound(promise));
      await openAt("/");
      await findScreen(OPEN);

      const main = within(screen.getByRole("main"));
      expect(
        await main.findByRole("table", { name: "프로젝트를 찾는 중" }),
      ).toBeDefined();

      resolve();
      expect(await screen.findByRole("heading", { name: TITLE })).toBeDefined();
      expect(
        main.queryByRole("table", { name: "프로젝트를 찾는 중" }),
      ).toBeNull();
    });
  });

  context("최근 7일의 것이 하나뿐인 경우", () => {
    it("단추에 그 이름을 쓴다", async () => {
      const state = serve({ projects: [SHOP_PICK, OLD_PICK] });
      await openFirst();
      await press("sample-shop 추가");

      expect(await findScreen(DASHBOARD)).toBeDefined();
      expect(state.sent).toEqual([{ add: ["sample-shop"], remove: [] }]);
    });
  });

  context("최근 7일의 것이 없는 경우", () => {
    it("없다고 쓰고 고르는 단추만 둔다", async () => {
      serve({ projects: [OLD_PICK] });
      await openFirst();

      expect(
        screen.getByText(
          "이 컴퓨터의 작업 기록에서 프로젝트 1개를 찾았어요. 최근 7일에 기록이 있는 것은 없어요.",
        ),
      ).toBeDefined();
      expect(
        within(screen.getByRole("main"))
          .getAllByRole("button")
          .flatMap(({ textContent }) => textContent || []),
      ).toEqual(["1개에서 고르기"]);
    });
  });

  context("창에서 하나를 골라 추가한 경우", () => {
    it("창은 열려 있고, 닫으면 대시보드의 본문에 초점이 있다", async () => {
      serve({ projects: [SHOP_PICK, OLD_PICK] });
      await openFirst();
      await press("2개에서 고르기");
      const picker = await findPicker();
      await userEvent.click(
        picker.getByRole("button", { name: "sample-shop 추가" }),
      );
      await picker.findByRole("button", { name: "sample-shop 빼기" });
      await waitFor(() => {
        expect(menuNames()).toEqual(["sample-shop"]);
      });
      expect(screen.getByRole("dialog", { name: OPEN })).toBeDefined();

      await press("프로젝트 추가 닫기");
      expect(await findScreen(DASHBOARD)).toBeDefined();
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });

  context("저장의 답이 아직 안 온 경우", () => {
    it("두 단추를 잠그고 초점을 지키며 한 번만 보낸다", async () => {
      const state = serve({ projects: [SHOP_PICK, NOTES_PICK] });
      const { promise, resolve } = Promise.withResolvers<void>();
      state.held = promise;
      await openFirst();
      await press("2개 모두 추가");
      const saving = await screen.findByRole("button", {
        name: "저장하는 중",
      });
      await userEvent.click(
        screen.getByRole("button", { name: "2개에서 고르기" }),
      );
      expect(screen.queryByRole("dialog")).toBeNull();

      act(() => saving.focus());
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(saving);
      expect(state.sent).toHaveLength(1);

      resolve();
      expect(await findScreen(DASHBOARD)).toBeDefined();
    });
  });

  context("저장은 됐고 목록의 답이 아직 안 온 경우", () => {
    it("메뉴에는 바로 보이고, 단추는 화면이 열릴 때까지 잠겨 있다", async () => {
      const state = serve({ projects: [SHOP_PICK, NOTES_PICK] });
      await openFirst();
      const release = holdLists(state);
      await press("2개 모두 추가");

      await waitFor(() => {
        expect(menuNames()).toEqual(["sample-shop", "sample-notes"]);
      });
      expect(
        screen
          .getByRole("button", { name: "저장하는 중" })
          .getAttribute("aria-disabled"),
      ).toBe("true");
      expect(screen.getByRole("heading", { name: TITLE })).toBeDefined();

      await release();
      expect(await findScreen(DASHBOARD)).toBeDefined();
    });
  });

  context("추가한 뒤의 대시보드가 아직 안 온 경우", () => {
    it("추가하기 전의 답을 보이지 않고 뼈대를 보인다", async () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      serve({ projects: [SHOP_PICK] });
      server.use(
        dashboardHandlers.every((days, lastDay) => ({
          ...dashboardOf(days, lastDay),
          projects: [],
        })),
      );
      await openFirst();
      server.use(dashboardHandlers.held(promise, 7));
      await press("sample-shop 추가");
      await findScreen(DASHBOARD);

      const summary = await screen.findByRole("region", { name: "요약" });
      expect(summary.getAttribute("aria-busy")).toBe("true");
      expect(screen.queryByText("이 기간의 기록이 없어요")).toBeNull();

      resolve();
      expect(
        await screen.findByRole("list", { name: "프로젝트별 요약" }),
      ).toBeDefined();
    });
  });

  context("추가한 뒤의 대시보드를 받지 못한 경우", () => {
    it("못 불러왔다고 알린다", async () => {
      serve({ projects: [SHOP_PICK] });
      server.use(
        dashboardHandlers.every((days, lastDay) => ({
          ...dashboardOf(days, lastDay),
          projects: [],
        })),
      );
      await openFirst();
      server.use(dashboardHandlers.silent());
      await press("sample-shop 추가");

      expect(
        await screen.findByText("대시보드를 불러오지 못했어요"),
      ).toBeDefined();
    });
  });

  context("저장이 실패한 경우", () => {
    it("까닭과 파일의 자리를 보이고 다시 누를 수 있다", async () => {
      serve({ projects: [SHOP_PICK, NOTES_PICK] });
      server.use(projectPickHandlers.unsaved());
      await openFirst();
      await press("2개 모두 추가");
      const { textContent } = await screen.findByRole("alert");
      expect(textContent).toContain("저장하지 못했어요.");
      expect(textContent).toContain(`이 파일에 쓸 수 없어요: ${LIST_FILE}`);

      await press("2개 모두 추가");
      expect(await findScreen(DASHBOARD)).toBeDefined();
    });
  });

  context("저장은 됐고 목록을 다시 받다 실패한 경우", () => {
    it("화면 위 띠로 알리고, 다시 시도하면 대시보드를 연다", async () => {
      serve({ projects: [SHOP_PICK] });
      await openFirst();
      server.use(dayHandlers.failedProjects());
      await press("sample-shop 추가");

      expect(
        await screen.findByText(
          "프로젝트 목록을 다시 받지 못했어요. 앞의 목록이에요.",
        ),
      ).toBeDefined();

      serve({ projects: [{ ...SHOP_PICK, isAdded: true }] });
      await press("다시 시도");
      expect(await findScreen(DASHBOARD)).toBeDefined();
    });
  });

  context("다른 탭에서 추가한 경우", () => {
    it("대시보드로 바뀐다", async () => {
      const state = serve({ projects: [SHOP_PICK] });
      await openFirst();
      state.projects = [{ ...SHOP_PICK, isAdded: true }];
      await notifyListChanged();

      expect(await findScreen(DASHBOARD)).toBeDefined();
    });
  });

  context("찾은 프로젝트도 없는 경우", () => {
    it("기록이 없다고 쓰고, 단추가 기록 폴더의 창을 연다", async () => {
      serve({ projects: [], unknownSessions: 0 });
      await openAt("/");

      expect(
        await screen.findByRole("heading", {
          name: "프로젝트를 찾지 못했어요",
        }),
      ).toBeDefined();
      expect(
        screen.getByText(
          "이 컴퓨터에 작업 기록이 없어요. 기록을 찾은 폴더를 확인해 주세요.",
        ),
      ).toBeDefined();
      await press("기록 폴더 보기");
      expect(
        await screen.findByRole("dialog", { name: "기록 폴더 3개" }),
      ).toBeDefined();
    });
  });
});

describe("보던 화면에서 연 창", () => {
  context("추가한 것을 모두 뺀 경우", () => {
    it("창은 그대로이고 추가한 것이 없다고 쓴다", async () => {
      serve({ projects: [{ ...SHOP_PICK, isAdded: true }, OLD_PICK] });
      await openAt(SHOP);
      await findScreen("sample-shop");
      await press(OPEN);
      const picker = await findPicker();
      const choose = (name: RegExp) =>
        userEvent.click(picker.getByRole("radio", { name }));
      await choose(/^추가함/);
      await userEvent.click(
        picker.getByRole("button", { name: "sample-shop 빼기" }),
      );
      await picker.findByRole("button", { name: "sample-shop 빼기 되돌리기" });
      await choose(/^추가 안 함/);
      await choose(/^추가함/);

      expect(picker.getByText("추가한 프로젝트가 없어요")).toBeDefined();
    });
  });
});

describe("추가한 프로젝트의 목록 파일을 못 읽은 화면", () => {
  const BANNER = `추가한 프로젝트의 목록 파일을 읽지 못했어요. ${LIST_FILE}`;
  const findBroken = () =>
    screen.findByRole("heading", { name: "목록 파일을 고쳐야 볼 수 있어요" });

  it("파일의 자리와 할 일을 보이고 추가를 막으며, 고친 뒤에는 「다시 시도」로 대시보드를 연다", async () => {
    server.use(...dayHandlers.brokenLists());
    await openAt("/");
    await findBroken();

    expect(await findScreen("목록 읽지 못함")).toBeDefined();
    expect(await screen.findByText(BANNER)).toBeDefined();
    expect(
      screen.getByText(/고칠 수 없으면 파일을 지워 주세요\./),
    ).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: OPEN }));
    expect(screen.queryByRole("dialog")).toBeNull();

    serve({ projects: [{ ...SHOP_PICK, isAdded: true }] });
    await press("다시 시도");
    expect(await findScreen(DASHBOARD)).toBeDefined();
    expect(screen.queryByText(BANNER)).toBeNull();
  });

  context("보던 중에 깨진 경우", () => {
    it("앞에 받은 프로젝트를 메뉴와 본문에 남기지 않는다", async () => {
      serve({ projects: [{ ...SHOP_PICK, isAdded: true }] });
      await openAt(SHOP);
      await findScreen("sample-shop");
      server.use(...dayHandlers.brokenLists());
      await notifyListChanged();

      await findBroken();
      expect(menuNames()).toEqual([]);
      expect(screen.queryByText("sample-shop")).toBeNull();
    });
  });

  context("상태를 받지 못한 경우", () => {
    it("자리 없이 까닭을 쓴다", async () => {
      server.use(...dayHandlers.brokenLists(), ruleHandlers.failedStatus());
      await openAt("/");
      await findBroken();

      expect(
        await screen.findByText("추가한 프로젝트의 목록 파일을 읽지 못했어요."),
      ).toBeDefined();
    });
  });
});
