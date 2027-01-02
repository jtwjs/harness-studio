import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { StatusResponse } from "@/shared/api";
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
  status,
} from "./test/open-app.tsx";
import { findPicker, OPEN, pickOf, serve } from "./test/project-pick.ts";

const READING = /기록을 읽는 중/;
const SHOP_PICK = pickOf("sample-shop", { isAdded: true, lastDay: LAST_DAY });
const RECIPE_PICK = pickOf("sample-recipe", { lastDay: LAST_DAY });

const indexOf = (over: Partial<StatusResponse["index"]>): StatusResponse => ({
  ...status,
  index: { ...status.index, ...over },
});
const reading = (projects: string[]) =>
  indexOf({ state: "building", projects, readFiles: 212, totalFiles: 361 });

prepareApp();

beforeEach(() => {
  server.use(serveEmptyDay("sample-recipe", LAST_DAY));
});

describe("추가한 프로젝트의 기록을 읽는 동안의 띠", () => {
  context("읽는 것이 하나인 경우", () => {
    it("그 이름과 파일의 수를 쓴다", async () => {
      server.use(ruleHandlers.status(reading(["sample-shop"])));
      await openAt(SHOP);

      expect((await screen.findByText(READING)).textContent).toBe(
        "sample-shop의 기록을 읽는 중 · 파일 212/361",
      );
    });
  });

  context("읽는 것이 여럿인 경우", () => {
    it("이름 대신 수를 쓴다", async () => {
      server.use(ruleHandlers.status(reading(["sample-shop", "sample-works"])));
      await openAt(SHOP);

      expect((await screen.findByText(READING)).textContent).toBe(
        "프로젝트 2개의 기록을 읽는 중 · 파일 212/361",
      );
    });
  });

  context("읽는 것의 이름을 모르는 경우", () => {
    it("주소에 쓰는 값을 보이지 않고 수를 쓴다", async () => {
      server.use(ruleHandlers.status(reading(["sample-unlisted"])));
      await openAt(SHOP);
      await findScreen("sample-shop");

      expect((await screen.findByText(READING)).textContent).toBe(
        "프로젝트 1개의 기록을 읽는 중 · 파일 212/361",
      );
      expect(screen.queryByText(/sample-unlisted/)).toBeNull();
    });
  });

  context("읽는 프로젝트가 없는 경우", () => {
    it("띠가 없다", async () => {
      server.use(ruleHandlers.status(reading([])));
      await openAt(SHOP);
      await findScreen("sample-shop");
      await screen.findByRole("button", { name: /기록 폴더/ });

      expect(screen.queryByText(/(읽는|색인) 중/)).toBeNull();
    });
  });

  context("창에서 하나를 추가한 경우", () => {
    it("새로 열지 않아도 그 이름의 띠가 뜬다", async () => {
      const state = serve({ projects: [SHOP_PICK, RECIPE_PICK] });
      server.use(
        ruleHandlers.changingStatus(() =>
          state.sent.length === 0 ? status : reading(["sample-recipe"]),
        ),
      );
      await openAt(SHOP);
      await findScreen("sample-shop");
      await press(OPEN);
      const picker = await findPicker();
      expect(screen.queryByText(READING)).toBeNull();
      await userEvent.click(
        picker.getByRole("button", { name: "sample-recipe 추가" }),
      );

      await waitFor(() => {
        expect(screen.getByText(READING).textContent).toBe(
          "sample-recipe의 기록을 읽는 중 · 파일 212/361",
        );
      });
    });
  });
});
