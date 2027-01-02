import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayHandlers, sampleProjects } from "@/entities/day/api/day.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { HOOK_ROW } from "@/shared/test/rule-samples.ts";
import {
  findScreen,
  folder,
  LAST_DAY,
  openAt,
  prepareApp,
  press,
  SHOP,
  status,
  WORKS,
} from "./test/open-app.tsx";
import { OPEN, pickOf, serve } from "./test/project-pick.ts";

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

const menu = () => screen.getByRole("navigation", { name: "프로젝트" });
const menuTexts = () =>
  within(menu())
    .getAllByRole("link")
    .map(({ textContent }) => textContent);
const isWidened = () =>
  screen.queryByRole("button", { name: SHRINK }) !== null &&
  menuTexts().includes("sample-shop");
const isShrunk = () =>
  screen.queryByRole("button", { name: WIDEN }) !== null &&
  menuTexts().includes("SS");
const openShop = async () => {
  await openAt(SHOP);
  await findScreen("sample-shop");
};

prepareApp();

describe("넓은 창의 옆 메뉴", () => {
  beforeEach(() => {
    server.use(ruleHandlers.list(RULES));
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe("머리 줄의 단추", () => {
    it("약자 대신 이름을 글로 보이고, 다시 줄인다", async () => {
      await openShop();
      expect(menuTexts()).toEqual(["H", "SE", "SN", "SS"]);

      await press(WIDEN);
      expect(menuTexts()).toEqual([
        "Harness",
        expect.stringMatching(/^sample-empty/),
        "sample-notes",
        "sample-shop",
      ]);
      expect(
        within(menu())
          .getByRole("link", { name: "sample-shop" })
          .getAttribute("aria-current"),
      ).toBe("true");
      expect(screen.queryByRole("button", { name: WIDEN })).toBeNull();

      await press(SHRINK);
      expect(menuTexts()).toEqual(["H", "SE", "SN", "SS"]);
    });
  });

  describe("m 키", () => {
    it("넓히고 줄이며, 한글 자판에서도 듣는다", async () => {
      await openShop();
      await userEvent.keyboard("m");
      expect(isWidened()).toBe(true);

      await userEvent
        .setup({ keyboardMap: [{ key: "ㅡ", code: "KeyM" }] })
        .keyboard("ㅡ");
      expect(isShrunk()).toBe(true);
    });

    context("누르고 있는 경우", () => {
      it("한 번만 넓힌다", async () => {
        await openShop();
        await userEvent.keyboard("{m>2/}");

        expect(isWidened()).toBe(true);
      });
    });

    context("글자를 치는 칸에 초점이 있는 경우", () => {
      it("메뉴가 그대로다", async () => {
        await openShop();
        const field = document.createElement("input");
        document.body.append(field);
        await userEvent.type(field, "m");

        expect(field.value).toBe("m");
        expect(isShrunk()).toBe(true);
        field.remove();
      });
    });

    context("안내 창이 열린 경우", () => {
      it("메뉴가 그대로이고, 닫으면 다시 듣는다", async () => {
        await openShop();
        await press("키 조작 안내");
        await screen.findByRole("dialog", { name: "키 조작" });
        await userEvent.keyboard("m");
        await press("안내 닫기");
        expect(isShrunk()).toBe(true);

        await userEvent.keyboard("m");
        expect(isWidened()).toBe(true);
      });
    });

    context("어느 화면에서든 도움말에서 글자 키를 끈 경우", () => {
      it.each([SHOP, WORKS, HARNESS])(
        "도움말에 m이 적혀 있고, 끄면 단추로만 넓힌다: %s",
        async (path) => {
          await openAt(path);
          await screen.findByRole("link", { name: "sample-shop" });
          await press("키 조작 안내");
          const guide = within(
            await screen.findByRole("dialog", { name: "키 조작" }),
          );
          expect(
            guide
              .getAllByRole("listitem")
              .map(({ textContent }) => textContent.replaceAll(/\s/g, "")),
          ).toContain("메뉴넓히고줄이기m");
          await userEvent.click(guide.getByRole("switch", { name: "글자 키" }));
          await press("안내 닫기");

          await userEvent.keyboard("m");
          expect(isShrunk()).toBe(true);
          await press(WIDEN);
          expect(isWidened()).toBe(true);
        },
      );
    });
  });

  describe("넓힌 상태", () => {
    it("다른 프로젝트와 화면으로 가도, 다시 열어도 그대로다", async () => {
      await openShop();
      await press(WIDEN);
      await userEvent.click(
        within(menu()).getByRole("link", { name: "sample-notes" }),
      );
      await findScreen("sample-notes");
      expect(isWidened()).toBe(true);
      await userEvent.click(
        within(menu()).getByRole("link", { name: "Harness" }),
      );
      await findScreen("Harness");
      expect(isWidened()).toBe(true);

      cleanup();
      await openShop();
      expect(isWidened()).toBe(true);
      await press(SHRINK);

      cleanup();
      await openShop();
      expect(isShrunk()).toBe(true);
    });

    context("저장소를 막아 둔 브라우저인 경우", () => {
      it("그 창에서는 넓힌 대로 돈다", async () => {
        const blocked = () => {
          throw new Error("막음");
        };
        vi.stubGlobal("localStorage", {
          getItem: blocked,
          setItem: blocked,
          clear: () => {},
        });
        await openShop();
        await press(WIDEN);
        await userEvent.click(
          within(menu()).getByRole("link", { name: "sample-notes" }),
        );
        await findScreen("sample-notes");

        expect(isWidened()).toBe(true);
      });
    });
  });

  describe("넓힌 메뉴에 보이는 것", () => {
    context("프로젝트를 아직 못 받은 경우", () => {
      it("Harness와 묶음의 이름을 먼저 보이고, 받으면 이름을 채운다", async () => {
        const held = Promise.withResolvers<void>();
        server.use(dayHandlers.heldProjects(held.promise, sampleProjects));
        await openAt(SHOP);
        await press(WIDEN);
        expect(menuTexts()).toEqual(["Harness"]);
        expect(within(menu()).getByText("프로젝트")).toBeDefined();

        held.resolve();
        await findScreen("sample-shop");
        expect(isWidened()).toBe(true);
      });
    });

    context("추가한 프로젝트가 하나도 없는 경우", () => {
      it("묶음의 이름 아래에 없다고 쓴다", async () => {
        serve({ projects: [pickOf("sample-old")] });
        await openAt("/");
        await findScreen(OPEN);
        await press(WIDEN);

        expect(menuTexts()).toEqual(["Harness"]);
        expect(within(menu()).getByText("프로젝트")).toBeDefined();
        expect(within(menu()).getByText("추가한 프로젝트 없음")).toBeDefined();
      });
    });

    context("기록이 없는 프로젝트가 섞인 경우", () => {
      it("그 프로젝트에만 「기록 없음」이 붙는다", async () => {
        await openShop();
        await press(WIDEN);

        expect(
          menuTexts().filter((text) => text.includes("기록 없음")),
        ).toEqual([expect.stringMatching(/^sample-empty/)]);
      });
    });

    context("못 읽은 폴더가 있는 경우", () => {
      it("「기록 폴더」 옆에 그 수를 글로 보이고, 누르면 창이 열린다", async () => {
        server.use(
          ruleHandlers.status({
            ...status,
            folders: [
              folder("rule-log", "unset"),
              folder("hook-log"),
              folder("session-log"),
              folder("data"),
            ],
          }),
        );
        await openShop();
        await press(WIDEN);
        const button = await screen.findByRole("button", {
          name: /못 읽은 폴더 1개/,
        });
        expect(button.textContent).toMatch(/^기록 폴더\s*못 읽음 1$/);
        expect(screen.getByRole("button", { name: "도움말" })).toBeDefined();

        await userEvent.click(button);
        expect(
          await screen.findByRole("dialog", { name: /못 읽은 폴더 1개/ }),
        ).toBeDefined();
      });
    });

    context("이름이 칸보다 긴 경우", () => {
      it("잘린 이름에만 온 이름의 풍선이 뜬다", async () => {
        const isCut = ({ textContent }: Element) =>
          textContent.includes("sample-notes");
        vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(
          function (this: Element) {
            return isCut(this) ? 300 : 100;
          },
        );
        vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(100);
        await openShop();
        await userEvent.keyboard("m");

        const focusOn = (name: string) => {
          act(() => within(menu()).getByRole("link", { name }).focus());
        };
        focusOn("sample-shop");
        expect(screen.queryByRole("tooltip")).toBeNull();

        focusOn("sample-notes");
        expect((await screen.findByRole("tooltip")).textContent).toBe(
          "sample-notes",
        );
      });
    });
  });

  describe("줄인 메뉴에 보이는 것", () => {
    context("기록이 없는 프로젝트에 올린 경우", () => {
      it("풍선이 이름과 「기록 없음」을 말한다", async () => {
        await openShop();
        await userEvent.hover(
          within(menu()).getByRole("link", { name: /^sample-empty/ }),
        );

        expect((await screen.findByRole("tooltip")).textContent).toMatch(
          /^sample-empty\s*기록 없음$/,
        );
      });
    });

    context("풍선이 뜬 채 m으로 넓히고, 떠난 뒤 m으로 줄인 경우", () => {
      it.each([
        [
          "마우스",
          (link: HTMLElement) => userEvent.hover(link),
          (link: HTMLElement) => userEvent.unhover(link),
        ],
        [
          "초점",
          (link: HTMLElement) => {
            act(() => link.focus());
            return Promise.resolve();
          },
          (link: HTMLElement) => {
            act(() => link.blur());
            return Promise.resolve();
          },
        ],
      ])("풍선이 다시 뜨지 않는다: %s", async (_, enter, leave) => {
        await openShop();
        const findLink = () =>
          within(menu()).getByRole("link", { name: "sample-notes" });
        await enter(findLink());
        await screen.findByRole("tooltip");

        await userEvent.keyboard("m");
        expect(isWidened()).toBe(true);
        await leave(findLink());
        await userEvent.keyboard("m");

        expect(isShrunk()).toBe(true);
        expect(screen.queryByRole("tooltip")).toBeNull();
      });
    });
  });
});
