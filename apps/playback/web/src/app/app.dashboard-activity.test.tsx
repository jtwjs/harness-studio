import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  dashboardHandlers,
  dashboardOf,
} from "@/entities/day/api/dashboard.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { DashboardResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { openAt, plainText, prepareApp, status } from "./test/open-app.tsx";

type Project = DashboardResponse["projects"][number];

const NO_RECORD = "기록 없음";

const findActivity = async () =>
  within(await screen.findByRole("region", { name: "활동" }));
const activityText = async () =>
  plainText(await screen.findByRole("region", { name: "활동" }));
const legendTexts = async () =>
  within((await findActivity()).getByRole("list", { name: "프로젝트별 행동" }))
    .getAllByRole("listitem")
    .map(plainText);
/** 낭독기에 주는 표의 줄이다. 첫 줄은 칸의 이름이다. */
const tableRows = async () =>
  within((await findActivity()).getByRole("table", { name: "칸마다의 행동" }))
    .getAllByRole("row")
    .map((row) =>
      [
        ...within(row).queryAllByRole("columnheader"),
        ...within(row).queryAllByRole("rowheader"),
        ...within(row).queryAllByRole("cell"),
      ].map(({ textContent }) => textContent),
    );

const answer = (change: (answer: DashboardResponse) => DashboardResponse) =>
  server.use(
    dashboardHandlers.every((days, lastDay) =>
      change(dashboardOf(days, lastDay)),
    ),
  );
const answerProjects = (change: (projects: Project[]) => Project[]) =>
  answer((given) => ({ ...given, projects: change(given.projects) }));

prepareApp();

describe("대시보드의 활동", () => {
  it("프로젝트마다의 행동 수와, 날마다의 합계와 프로젝트의 수를 보인다", async () => {
    await openAt("/");

    expect(await legendTexts()).toEqual(["sample-shop120", "sample-notes7"]);
    const rows = await tableRows();
    expect(rows).toHaveLength(8);
    expect(rows[0]).toEqual(["날", "합계", "sample-shop", "sample-notes"]);
    expect(rows[1]).toEqual(["11-26", "0", "0", "0"]);
    expect(rows[7]).toEqual(["12-02", "127", "120", "7"]);
    expect(await activityText()).toContain("12-02은14:00까지");
    expect(await activityText()).toContain("선은프로젝트");
  });

  context("프로젝트가 일곱이고 색이 여섯뿐인 경우", () => {
    it("이름표가 여섯과 「그 밖 1」이고 카드는 일곱이다", async () => {
      answerProjects(([shop]) =>
        Array.from({ length: 7 }, (_, index) => ({
          ...(shop as Project),
          key: `sample-${index}`,
          name: `sample-${index}`,
          colorIndex: index < 6 ? index : null,
        })),
      );
      await openAt("/");

      const legend = await legendTexts();
      expect(legend).toHaveLength(7);
      expect(legend.at(-1)).toBe("그밖1120");
      expect(
        within(
          screen.getByRole("list", { name: "프로젝트별 요약" }),
        ).getAllByRole("listitem"),
      ).toHaveLength(7);
    });
  });

  context("첫 세션 기록이 30일의 중간에 있는 경우", () => {
    it("그 앞의 날은 기록 없음이고 머리에 첫 기록의 날을 쓴다", async () => {
      answer((given) => ({
        ...given,
        firstActionAt: new Date("2026-11-18T10:00:00").toISOString(),
      }));
      await openAt("/?days=30");

      expect(await activityText()).toContain("11-18부터");
      const rows = await tableRows();
      expect(rows).toHaveLength(31);
      expect(rows.find(([day]) => day === "11-17")?.[1]).toBe(NO_RECORD);
      expect(rows.find(([day]) => day === "11-18")?.[1]).toBe("0");
    });
  });

  context("첫 세션 기록이 고른 날의 10시에 있는 경우", () => {
    it("0시부터 9시까지는 기록 없음이고 머리에 첫 기록의 때를 쓴다", async () => {
      answer((given) => ({
        ...given,
        firstActionAt: new Date("2026-12-02T10:20:00").toISOString(),
      }));
      await openAt("/?days=1");

      expect(await activityText()).toContain("10:20부터");
      const totals = (await tableRows())
        .slice(1)
        .map(([hour, total]) => [hour, total]);
      expect(totals).toHaveLength(24);
      expect(
        totals.filter(([, total]) => total === NO_RECORD).map(([hour]) => hour),
      ).toEqual(Array.from({ length: 10 }, (_, hour) => `${hour}시`));
      expect(totals[10]).toEqual(["10시", "0"]);
    });
  });

  context("세션 기록을 못 읽은 프로젝트가 있는 경우", () => {
    it("머리에 빠진 프로젝트의 이름을 쓰고 이름표에서 뺀다", async () => {
      answerProjects((projects) =>
        projects.map((project) =>
          project.key === "sample-notes"
            ? { ...project, actions: { none: "unreadable", files: 2 } }
            : project,
        ),
      );
      await openAt("/");

      expect(await activityText()).toContain("sample-notes빠짐");
      expect(await legendTexts()).toEqual(["sample-shop120"]);
    });
  });

  context("모든 프로젝트의 세션 기록을 못 읽은 경우", () => {
    it("그래프 대신 못 읽음을 보인다", async () => {
      answerProjects((projects) =>
        projects.map((project) => ({
          ...project,
          actions: { none: "unreadable", files: 2 },
        })),
      );
      await openAt("/");

      expect(await activityText()).toContain("못읽음");
      expect((await findActivity()).queryByRole("table")).toBeNull();
    });
  });

  context("오늘을 14시까지 읽은 경우", () => {
    it("15시부터는 아직 오지 않은 칸이다", async () => {
      await openAt("/?days=1");

      const hours = (await tableRows())
        .filter(([, total]) => total === "아직 오지 않음")
        .map(([hour]) => hour);
      expect(hours.at(0)).toBe("15시");
      expect(hours).toHaveLength(9);
    });
  });

  context("색인을 만드는 중인 경우", () => {
    it("그래프 대신 집계 중이라고 쓰고 읽은 만큼을 보인다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          index: {
            ...status.index,
            state: "building",
            readFiles: 62,
            totalFiles: 100,
          },
        }),
      );
      answer((given) => ({
        ...given,
        firstActionAt: null,
        projects: given.projects.map((project) => ({
          ...project,
          actions: { none: "counting" },
        })),
        totals: {
          ...given.totals,
          worked: { none: "counting" },
          bars: { none: "counting" },
        },
      }));
      await openAt("/");

      const activity = await activityText();
      expect(activity).toContain("세션기록을집계하고있어요");
      expect(activity).toContain("62%");
      expect((await findActivity()).queryByRole("table")).toBeNull();
    });
  });

  context("추가한 프로젝트가 하나인 경우", () => {
    it("선을 말하지 않고 그 프로젝트의 막대만 보인다", async () => {
      answerProjects(([shop]) => [shop as Project]);
      await openAt("/");

      expect(await legendTexts()).toEqual(["sample-shop120"]);
      expect(await activityText()).not.toContain("선은프로젝트");
    });
  });
});
