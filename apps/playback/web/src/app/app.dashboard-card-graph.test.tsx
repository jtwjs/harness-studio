import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  dashboardHandlers,
  dashboardOf,
} from "@/entities/day/api/dashboard.msw.ts";
import type { DashboardResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { openAt, plainText, prepareApp } from "./test/open-app.tsx";

type Project = DashboardResponse["projects"][number];

const SHOP_NAME = "sample-shop";
const GRAPH = { name: /^sample-shop의 행동 수/ };

const findShop = async () => {
  const cards = within(
    await screen.findByRole("list", { name: "프로젝트별 요약" }),
  ).getAllByRole("listitem");
  const shop = cards.find((card) =>
    within(card).queryByRole("link", { name: SHOP_NAME }),
  );
  if (!shop) throw new Error(`${SHOP_NAME}의 카드가 없다`);

  return shop;
};

const answerActions = (
  change: (actions: Project["actions"]) => Project["actions"],
) =>
  server.use(
    dashboardHandlers.every((days, lastDay) => {
      const answer = dashboardOf(days, lastDay);

      return {
        ...answer,
        projects: answer.projects.map((project) =>
          project.key === SHOP_NAME
            ? { ...project, actions: change(project.actions) }
            : project,
        ),
      };
    }),
  );
/** 마지막 날의 10시와 11시에, 30일이면 마지막 두 날에 행동이 30개와 90개 있다. */
const answerTwoSlots = () =>
  answerActions((actions) =>
    "none" in actions
      ? actions
      : {
          ...actions,
          slots:
            actions.slots.length === 30
              ? actions.slots.with(-2, 30).with(-1, 90)
              : actions.slots.with(-1, 0).with(-14, 30).with(-13, 90),
        },
  );

prepareApp();

describe("카드의 작은 그래프", () => {
  context("7일을 고른 경우", () => {
    it("시간마다의 행동과 가장 많은 때의 수, 요일을 보인다", async () => {
      answerTwoSlots();
      await openAt("/");

      const shop = plainText(await findShop());
      expect(shop).toContain("시간마다가장많은때90");
      expect(shop).toContain("목금토일월화수");
    });

    it("낭독기에 합과 가장 많은 때의 수를 준다", async () => {
      answerTwoSlots();
      await openAt("/");

      expect(
        within(await findShop()).getByRole("img", {
          name: "sample-shop의 행동 수. 합 120, 가장 많은 때 90",
        }),
      ).toBeDefined();
    });
  });

  context("30일을 고른 경우", () => {
    it("날마다의 행동과 가장 많은 날의 수를 보인다", async () => {
      answerTwoSlots();
      await openAt("/?days=30");

      const shop = await findShop();
      expect(plainText(shop)).toContain("날마다가장많은날90");
      expect(
        within(shop).getByRole("img", {
          name: "sample-shop의 행동 수. 합 120, 가장 많은 날 90",
        }),
      ).toBeDefined();
    });
  });

  context("하루를 고른 경우", () => {
    it("시간마다의 행동을 보이고 요일은 쓰지 않는다", async () => {
      answerTwoSlots();
      await openAt("/?days=1");

      const shop = plainText(await findShop());
      expect(shop).toContain("시간마다가장많은때90");
      expect(shop).not.toContain("목금토일월화수");
    });
  });

  describe.each<{ when: string; actions: Project["actions"] }>([
    { when: "세션 기록을 못 읽은", actions: { none: "unreadable", files: 2 } },
    { when: "세션 기록을 집계하는 중인", actions: { none: "counting" } },
    { when: "기간에 기록이 없는", actions: { none: "no-record" } },
  ])("$when 경우", ({ actions }) => {
    it("그래프를 그리지 않는다", async () => {
      answerActions(() => actions);
      await openAt("/");

      const shop = await findShop();
      expect(within(shop).queryByRole("img", GRAPH)).toBeNull();
      expect(plainText(shop)).not.toContain("가장많은때");
    });
  });
});
