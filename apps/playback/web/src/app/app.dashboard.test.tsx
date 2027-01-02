import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { context } from "@/shared/test/bdd.ts";
import {
  findScreen,
  openAt,
  prepareApp,
  press,
  searchValue,
  SHOP,
  tabs,
  WORKS,
} from "./test/open-app.tsx";

const DASHBOARD = "대시보드";
const HARNESS = "/devices";

const pickedPeriod = async () =>
  within(await screen.findByRole("group", { name: "기간" })).getByRole(
    "button",
    { pressed: true },
  ).textContent;

const dashboardLink = () =>
  within(screen.getByRole("navigation", { name: "프로젝트" })).getByRole(
    "link",
    { name: DASHBOARD },
  );

prepareApp();

describe("앱의 첫 주소", () => {
  it("대시보드를 열고, 메뉴에서 지금 화면으로 표시한다", async () => {
    await openAt("/");

    expect(await findScreen(DASHBOARD)).toBeDefined();
    expect(window.location.pathname).toBe("/");
    expect(dashboardLink().getAttribute("aria-current")).toBe("true");
    expect(screen.queryByRole("navigation", { name: "화면" })).toBeNull();
  });
});

describe("메뉴의 「대시보드」", () => {
  it.each([
    ["타임라인", SHOP, "sample-shop"],
    ["작업", WORKS, "sample-shop"],
    ["장치", "/p/sample-shop/devices", "sample-shop"],
    ["Harness", HARNESS, "Harness"],
  ])("%s 화면에서 누르면 대시보드로 돌아온다", async (_name, path, title) => {
    await openAt(path);
    await findScreen(title);
    expect(tabs().length).toBeGreaterThan(0);
    await userEvent.click(dashboardLink());

    expect(await findScreen(DASHBOARD)).toBeDefined();
    expect(window.location.pathname).toBe("/");
  });
});

describe("대시보드의 기간", () => {
  context("주소에 기간이 없는 경우", () => {
    it("7일이 골라져 있고, 30일을 누른 뒤의 주소를 다시 열면 30일이다", async () => {
      await openAt("/");
      expect(await pickedPeriod()).toBe("7일");
      const { length } = window.history;

      await press("30일");
      expect(await pickedPeriod()).toBe("30일");
      expect(searchValue("days")).toBe("30");
      expect(window.history.length).toBe(length);

      const address = `${window.location.pathname}${window.location.search}`;
      cleanup();
      await openAt(address);
      expect(await pickedPeriod()).toBe("30일");
    });
  });
});
