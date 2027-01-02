import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { dayHandlers, sampleProjects } from "@/entities/day/api/day.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { HOOK_ROW } from "@/shared/test/rule-samples.ts";
import {
  LAST_DAY,
  SHOP,
  WORKS,
  findDetail,
  findScreen,
  openAt,
  prepareApp,
  press,
  status,
} from "./test/open-app.tsx";

const DEVICES = "/p/sample-shop/devices";

const PROJECT_SCREENS = [
  { name: "타임라인", path: SHOP, title: "sample-shop" },
  { name: "작업", path: WORKS, title: "sample-shop" },
  { name: "장치", path: DEVICES, title: "sample-shop" },
];
const SCREENS = [
  { name: "첫 주소", path: "/", title: "대시보드" },
  ...PROJECT_SCREENS,
  { name: "Harness", path: "/devices", title: "Harness" },
];

const NO_JUDGMENTS = { none: "no-record" } as const;
const RULES: RulesResponse = {
  project: "sample-shop",
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: "2026-11-05T00:00:00.000Z", violations: null },
  nextCounts: [],
  offListHooks: [],
  rows: [HOOK_ROW],
  judgments: { must: NO_JUDGMENTS, recommended: NO_JUDGMENTS },
  measured: sampleProjects.measured,
};

const holdProjects = () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  server.use(dayHandlers.heldProjects(promise, sampleProjects));

  return resolve;
};

const findListed = async (title: string) => {
  await waitFor(() => {
    const menu = screen.getByRole("navigation", {
      name: "프로젝트",
      hidden: true,
    });
    within(menu).getByRole("link", { name: "sample-notes", hidden: true });
  });

  return screen.findByRole("heading", { level: 1, name: title, hidden: true });
};

const pressByKey = async (button: HTMLElement) => {
  act(() => button.focus());
  await userEvent.keyboard("{Enter}");
};

prepareApp();

describe("프로젝트 목록이 오기 전에 연 화면", () => {
  context("도움말을 연 뒤 목록이 온 경우", () => {
    it.each(SCREENS)(
      "도움말이 열려 있고 본문의 요소가 그대로다: $name",
      async ({ path, title }) => {
        const release = holdProjects();
        await openAt(path);
        const main = await screen.findByRole("main");
        await press("키 조작 안내");
        const guide = await screen.findByRole("dialog", { name: "키 조작" });
        release();
        await findListed(title);

        expect(screen.getByRole("dialog", { name: "키 조작" })).toBe(guide);
        expect(guide.contains(document.activeElement)).toBe(true);
        expect(screen.getByRole("main", { hidden: true })).toBe(main);
      },
    );
  });

  context("폴더 알림의 「다시 시도」를 키로 누른 뒤 목록이 온 경우", () => {
    it.each(PROJECT_SCREENS)(
      "초점이 본문에 남는다: $name",
      async ({ path, title }) => {
        const release = holdProjects();
        server.use(ruleHandlers.failedStatus());
        await openAt(path);
        const retry = await screen.findByRole("button", { name: "다시 시도" });
        server.use(ruleHandlers.status(status));
        await pressByKey(retry);
        await waitFor(() => {
          expect(document.activeElement).toBe(screen.getByRole("main"));
        });
        release();
        await findListed(title);

        expect(document.activeElement).toBe(screen.getByRole("main"));
      },
    );
  });
});

describe("프로젝트 목록을 못 받은 화면", () => {
  context("「다시 시도」를 키로 눌러 받은 경우", () => {
    it.each([
      { name: "첫 주소", path: "/", title: "대시보드" },
      { name: "타임라인", path: SHOP, title: "sample-shop" },
    ])("초점이 본문으로 간다: $name", async ({ path, title }) => {
      server.use(dayHandlers.failedProjects());
      await openAt(path);
      const retry = await screen.findByRole("button", { name: "다시 시도" });
      server.use(dayHandlers.projects(sampleProjects));
      await pressByKey(retry);
      await findScreen(title);

      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });

  context("창으로 돌아온 경우", () => {
    it("까닭과 화면의 이름을 그대로 둔다", async () => {
      server.use(dayHandlers.failedProjects());
      await openAt(SHOP);
      await screen.findByRole("heading", {
        name: "프로젝트 목록을 받지 못했어요",
      });
      server.use(dayHandlers.projects(sampleProjects));
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

      expect(
        screen.getByRole("heading", { name: "프로젝트 목록을 받지 못했어요" }),
      ).toBeDefined();
      expect(await findScreen("playback")).toBeDefined();
    });
  });
});

describe("다른 프로젝트로 옮긴 화면", () => {
  context("상세를 열어 둔 경우", () => {
    it.each([
      { name: "타임라인", path: `${SHOP}?action=list-07` },
      { name: "작업", path: `${WORKS}?work=work-list` },
      { name: "장치", path: `${DEVICES}?hook=${HOOK_ROW.id}` },
    ])(
      "상세를 닫고 그 프로젝트의 마지막 날을 연다: $name",
      async ({ path }) => {
        server.use(ruleHandlers.list(RULES));
        await openAt(path);
        await findDetail();
        await userEvent.click(
          screen.getByRole("link", { name: "sample-notes" }),
        );
        await findScreen("sample-notes");

        expect(
          screen.queryByRole("complementary", { name: "상세" }),
        ).toBeNull();
        expect(screen.queryByText(/기록에서 찾지 못했어요\.$/)).toBeNull();
        const worksTab = within(
          screen.getByRole("navigation", { name: "화면" }),
        ).getByRole("link", { name: "작업" });
        expect(worksTab.getAttribute("href")).toContain("2026-11-28");
      },
    );
  });
});
