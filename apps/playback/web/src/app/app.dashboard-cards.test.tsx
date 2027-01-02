import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  dashboardHandlers,
  dashboardOf,
} from "@/entities/day/api/dashboard.msw.ts";
import type { DashboardResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  openAt,
  plainText,
  prepareApp,
  searchValue,
  serveEmptyDay,
  SHOP,
} from "./test/open-app.tsx";

type Project = DashboardResponse["projects"][number];

const SHOP_NAME = "sample-shop";
const NOTES_NAME = "sample-notes";
const EMPTY_NAME = "sample-empty";

const findCards = async () =>
  within(
    await screen.findByRole("list", { name: "프로젝트별 요약" }),
  ).getAllByRole("listitem");
const findCard = async (name: string) => {
  const card = (await findCards()).find((each) =>
    within(each).queryByRole("link", { name }),
  );
  if (!card) throw new Error(`${name}의 카드가 없다`);

  return card;
};
const cardText = async (name: string) => plainText(await findCard(name));
const cardNames = async () =>
  (await findCards()).map((card) => within(card).getByRole("link").textContent);
const colorOf = (card: HTMLElement) =>
  /project-\d/.exec(card.innerHTML)?.[0] ?? null;

const answerProjects = (change: (projects: Project[]) => Project[]) =>
  server.use(
    dashboardHandlers.every((days, lastDay) => {
      const answer = dashboardOf(days, lastDay);

      return { ...answer, projects: change(answer.projects) };
    }),
  );
const answerShop = (over: Partial<Project>) =>
  answerProjects((projects) =>
    projects.map((project) =>
      project.key === SHOP_NAME ? { ...project, ...over } : project,
    ),
  );

prepareApp();

describe("프로젝트의 카드", () => {
  it("마지막 행동과 작업, 기간의 수, 가장 많이 위반한 규칙을 보인다", async () => {
    answerShop({
      verdicts: {
        kept: 9,
        violated: 4,
        mostViolated: { rule: "sample-rule-1", violated: 3 },
      },
    });
    await openAt("/");

    const shop = await cardText(SHOP_NAME);
    for (const words of [
      "12-0213:00",
      "feature/cart-total",
      "1일활동",
      "3작업",
      "4위반",
      "행동120",
      "sample-rule-1",
      "위반3",
    ]) {
      expect(shop).toContain(words);
    }
    expect(await cardText(NOTES_NAME)).toContain("기준브랜치에서한일");
  });

  it("서버가 준 차례로 놓고, 차례가 바뀌어도 색은 그대로다", async () => {
    await openAt("/");
    expect(await cardNames()).toEqual([SHOP_NAME, NOTES_NAME, EMPTY_NAME]);
    const before = [
      colorOf(await findCard(SHOP_NAME)),
      colorOf(await findCard(NOTES_NAME)),
    ];
    expect(before).toEqual(["project-1", "project-2"]);

    cleanup();
    answerProjects((projects) => projects.toReversed());
    await openAt("/");

    expect(await cardNames()).toEqual([EMPTY_NAME, NOTES_NAME, SHOP_NAME]);
    expect([
      colorOf(await findCard(SHOP_NAME)),
      colorOf(await findCard(NOTES_NAME)),
    ]).toEqual(before);
  });

  context("색을 받지 못한 프로젝트인 경우", () => {
    it("프로젝트의 색을 쓰지 않는다", async () => {
      answerShop({ colorIndex: null });
      await openAt("/");

      expect(colorOf(await findCard(SHOP_NAME))).toBeNull();
    });
  });

  context("하루를 고른 경우", () => {
    it("활동한 날의 수를 쓰지 않는다", async () => {
      await openAt("/?days=1");

      const shop = await cardText(SHOP_NAME);
      expect(shop).toContain("3작업");
      expect(shop).not.toContain("활동");
    });
  });

  it.each([
    ["작업과 세션", 4, 4, "1일활동4작업4세션1위반"],
    ["세션만", 0, 10, "1일활동10세션1위반"],
    ["작업만", 2, 0, "1일활동2작업1위반"],
  ])("있는 것의 수만 쓴다: %s", async (_name, works, sessions, counts) => {
    answerProjects((projects) =>
      projects.map((project) =>
        "none" in project.actions
          ? project
          : { ...project, actions: { ...project.actions, works, sessions } },
      ),
    );
    await openAt("/");

    expect(await cardText(SHOP_NAME)).toContain(counts);
  });

  context("마지막 작업에 브랜치가 없는 경우", () => {
    it("「브랜치 없이 한 일」이라고 쓴다", async () => {
      answerProjects((projects) =>
        projects.map((project) =>
          "none" in project.actions
            ? project
            : {
                ...project,
                actions: {
                  ...project.actions,
                  lastWork: { kind: "no-branch" },
                },
              },
        ),
      );
      await openAt("/");

      expect(await cardText(SHOP_NAME)).toContain("브랜치없이한일");
    });
  });
});

describe("카드의 규칙 준수율", () => {
  it("비율과 분수를 같이 쓴다", async () => {
    await openAt("/");

    const shop = await cardText(SHOP_NAME);
    expect(shop).toContain("90%");
    expect(shop).toContain("9/10");
  });

  it.each([
    ["판정이 없음", { none: "no-record" }, "기록없음", "판정한규칙이없어요"],
    [
      "하네스가 없음",
      { none: "no-harness" },
      "하네스없음",
      "판정한규칙이없어요",
    ],
    [
      "위반이 없음",
      { kept: 41, violated: 0, mostViolated: null },
      "100%",
      "위반한규칙이없어요",
    ],
    ["기록을 못 읽음", { none: "unreadable" }, "못읽음", "행동120"],
  ] as const)("%s", async (_name, verdicts, rate, rule) => {
    answerShop({ verdicts });
    await openAt("/");

    const shop = await cardText(SHOP_NAME);
    expect(shop).toContain(rate);
    expect(shop).toContain(rule);
    expect(shop).not.toMatch(/(?<!\d)0%/);
  });
});

describe("행동의 수가 없는 카드", () => {
  context("고른 기간에만 기록이 없는 경우", () => {
    it("마지막 때와 「이 기간의 기록 없음」만 쓴다", async () => {
      answerShop({
        lastActionAt: {
          value: new Date("2026-11-08T16:40:00").toISOString(),
        },
        actions: { none: "no-record" },
        verdicts: { none: "no-record" },
      });
      await openAt("/");

      expect(await cardText(SHOP_NAME)).toBe(
        "sample-shop11-0816:40이기간의기록없음",
      );
    });
  });

  context("기록이 한 번도 없는 경우", () => {
    it("「기록 없음」만 쓴다", async () => {
      await openAt("/");

      expect(await cardText(EMPTY_NAME)).toBe("sample-empty기록없음");
    });
  });

  context("색인을 만드는 중인 경우", () => {
    it("행동이 「집계 중」이고 규칙 준수율은 수로 보인다", async () => {
      answerShop({
        lastActionAt: { none: "counting" },
        actions: { none: "counting" },
      });
      await openAt("/");

      const shop = await cardText(SHOP_NAME);
      expect(shop).toContain("집계중");
      expect(shop).not.toContain("작업");
      expect(shop).toContain("90%");
    });
  });

  context("세션 기록을 못 읽은 경우", () => {
    it("못 읽은 수와 까닭을 쓰고, 「다시 시도」를 누르면 다시 받는다", async () => {
      answerShop({
        lastActionAt: { none: "unreadable" },
        actions: { none: "unreadable", files: 2 },
      });
      await openAt("/");

      const shop = await cardText(SHOP_NAME);
      expect(shop).toContain("못읽음");
      expect(shop).toContain("세션기록2개를읽지못했어요");
      expect(shop).toContain("90%");

      server.use(dashboardHandlers.every());
      await userEvent.click(
        within(await findCard(SHOP_NAME)).getByRole("button", {
          name: "다시 시도",
        }),
      );
      await waitFor(async () => {
        expect(await cardText(SHOP_NAME)).toContain("행동120");
      });
    });

    it("「다시 시도」를 키로 누르면 받은 뒤에 초점이 요약으로 간다", async () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      answerShop({
        lastActionAt: { none: "unreadable" },
        actions: { none: "unreadable", files: 2 },
      });
      await openAt("/");
      const retry = within(await findCard(SHOP_NAME)).getByRole("button", {
        name: "다시 시도",
      });
      server.use(dashboardHandlers.held(promise, 7));
      act(() => retry.focus());
      await userEvent.keyboard("{Enter}");
      expect(
        await screen.findByRole("button", { name: "받는 중" }),
      ).toBeDefined();

      resolve();
      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("region", { name: "요약" }),
        );
      });
    });
  });

  context("모든 프로젝트에 고른 기간의 기록이 없는 경우", () => {
    it("카드 위에 기간을 바꾸라고 안내한다", async () => {
      await openAt("/");
      await findCards();
      expect(screen.queryByText("이 기간의 기록이 없어요")).toBeNull();

      cleanup();
      answerProjects((projects) =>
        projects.map((project) => ({
          ...project,
          actions: { none: "no-record" },
        })),
      );
      await openAt("/");

      expect(await screen.findByText("이 기간의 기록이 없어요")).toBeDefined();
      expect(
        screen.getByText("기간을 바꾸면 다른 날의 기록을 볼 수 있어요"),
      ).toBeDefined();
      expect(await findCards()).toHaveLength(3);
    });
  });
});

describe("마지막 행동을 다 알지 못하는 카드", () => {
  it.each([
    ["집계 중", { none: "counting" }, { none: "counting" }],
    ["못 읽음", { none: "unreadable" }, { none: "unreadable", files: 2 }],
  ] as const)(
    "%s이면 마지막 때와 작업을 쓰지 않고, 누르면 날 없이 연다",
    async (_name, lastActionAt, actions) => {
      answerShop({ lastActionAt, actions });
      await openAt("/");

      const shop = await cardText(SHOP_NAME);
      expect(shop).not.toMatch(/\d\d:\d\d/);
      expect(shop).not.toContain("feature/cart-total");
      expect(
        within(await findCard(SHOP_NAME))
          .getByRole("link")
          .getAttribute("href"),
      ).toBe(SHOP);
      expect(await cardText(NOTES_NAME)).toMatch(/\d\d:\d\d/);
    },
  );
});

describe("카드의 링크", () => {
  const hrefOf = async (name: string) =>
    within(await findCard(name))
      .getByRole("link")
      .getAttribute("href");

  it("고른 기간에 마지막으로 행동한 날의 타임라인을 연다", async () => {
    server.use(serveEmptyDay(SHOP_NAME, "2026-11-24"));
    answerProjects((projects) =>
      projects.map((project) =>
        "none" in project.actions
          ? project
          : {
              ...project,
              lastActionAt: {
                value: new Date("2026-12-02T13:00:00").toISOString(),
              },
              actions: { ...project.actions, lastDay: "2026-11-24" },
            },
      ),
    );
    await openAt("/?day=2026-11-25");
    await userEvent.click(within(await findCard(SHOP_NAME)).getByRole("link"));

    await waitFor(() => {
      expect(window.location.pathname).toBe(SHOP);
    });
    expect(searchValue("day")).toBe("2026-11-24");
  });

  context("고른 기간에 행동이 없는 경우", () => {
    it("마지막으로 행동한 날을 열고, 기록이 없으면 날 없이 연다", async () => {
      answerShop({
        lastActionAt: {
          value: new Date("2026-11-08T16:40:00").toISOString(),
        },
        actions: { none: "no-record" },
      });
      await openAt("/");

      expect(await hrefOf(SHOP_NAME)).toContain("2026-11-08");
      expect(await hrefOf(EMPTY_NAME)).toBe("/p/sample-empty/timeline");
    });
  });
});
