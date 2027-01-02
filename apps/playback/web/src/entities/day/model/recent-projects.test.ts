import { describe, expect, it } from "vitest";
import { sampleFound } from "../api/day.msw.ts";
import { recentProjects } from "./recent-projects.ts";
import type { ProjectPick } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";

const pick = (key: string, lastDay: string | null): ProjectPick => ({
  key,
  name: key,
  short: "AB",
  folder: `~/work/${key}`,
  lastDay,
  sessions: 1,
  isAdded: false,
});
const recentKeys = (...projects: ProjectPick[]) =>
  recentProjects({
    ...sampleFound,
    projects,
    measured: {
      ...sampleFound.measured,
      readAt: new Date(2027, 0, 2, 12).toISOString(),
    },
  }).map(({ key }) => key);

describe("최근 7일에 기록이 있는 프로젝트", () => {
  it("오늘을 넣어 이레 안의 것만 낸다", () => {
    expect(
      recentKeys(
        pick("today", "2027-01-02"),
        pick("first-day", "2026-12-27"),
        pick("day-before", "2026-12-26"),
      ),
    ).toEqual(["today", "first-day"]);
  });

  it("마지막 날이 늦은 차례로 내고, 날이 같은 것은 받은 차례를 지킨다", () => {
    expect(
      recentKeys(
        pick("older", "2026-12-30"),
        pick("same-b", "2027-01-01"),
        pick("same-a", "2027-01-01"),
      ),
    ).toEqual(["same-b", "same-a", "older"]);
  });

  context("기록이 없는 프로젝트뿐인 경우", () => {
    it("아무것도 내지 않는다", () => {
      expect(recentKeys(pick("gone", null))).toEqual([]);
    });
  });
});
