import { describe, expect, it } from "bun:test";
import type { DashboardWork, PeriodDays } from "../contract.ts";
import { context } from "../test/bdd.ts";
import {
  buildProjectActions,
  type ProjectCalls,
  slotStartsOf,
  sumActions,
} from "./dashboard-actions.ts";

const LAST_DAY = "2026-12-19";
const WEEK = { days: 7, lastDay: LAST_DAY } as const;
const PERIODS: PeriodDays[] = [1, 7, 30];

const timeAt = (day: number, hour = 0, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();

type Count = ProjectCalls["counts"][number];
const countAt = (
  atMs: number,
  {
    calls = 1,
    branch = "feature/sample",
    session = "sess-0001",
    file = `/records/${session}.jsonl`,
  }: Partial<Pick<Count, "calls" | "branch" | "session" | "file">> = {},
): Count => ({ file, session, branch, atMs, lastMs: atMs, calls });

const projectOf = (
  counts: Count[],
  over: Partial<ProjectCalls> = {},
): ProjectCalls => ({
  key: "sample-shop",
  counts,
  branches: counts.flatMap(({ branch }) => branch ?? []),
  baseBranches: ["main"],
  lastMs:
    counts.length === 0
      ? null
      : Math.max(...counts.map(({ lastMs }) => lastMs)),
  missing: null,
  ...over,
});

const countedOf = (
  calls: ProjectCalls,
  period: { days: PeriodDays; lastDay: string } = WEEK,
) => {
  const { actions } = buildProjectActions(calls, period);
  if ("none" in actions) throw new Error(`수가 없다: ${actions.none}`);

  return actions;
};
const sum = (counts: number[]) =>
  counts.reduce((total, count) => total + count, 0);

describe("한 프로젝트의 행동", () => {
  it("나란히 일한 에이전트의 행동도 그날의 칸에 더한다", () => {
    const { slots } = countedOf(
      projectOf([
        countAt(timeAt(18, 9), { calls: 3 }),
        countAt(timeAt(18, 9, 45), {
          calls: 2,
          file: "/records/agent-1.jsonl",
        }),
      ]),
    );

    expect(slots).toHaveLength(168);
    expect(slots[5 * 24 + 9]).toBe(5);
    expect(sum(slots)).toBe(5);
  });

  it("행동이 있던 날을 세고 그 마지막 날을 낸다", () => {
    const { activeDays, lastDay } = countedOf(
      projectOf([
        countAt(timeAt(13, 0)),
        countAt(timeAt(15, 23, 45)),
        countAt(timeAt(17, 12), { file: "/records/agent-1.jsonl" }),
        countAt(timeAt(17, 18)),
      ]),
    );

    expect(activeDays).toBe(3);
    expect(lastDay).toBe("2026-12-17");
  });

  it("브랜치마다 작업 하나, 기준 브랜치의 세션마다 작업 하나로 센다", () => {
    const { works } = countedOf(
      projectOf([
        countAt(timeAt(17), { branch: "feature/cart" }),
        countAt(timeAt(17), { branch: "feature/cart", session: "sess-0002" }),
        countAt(timeAt(18), { branch: "feature/search" }),
        countAt(timeAt(18), { branch: "main", session: "sess-0003" }),
        countAt(timeAt(19), { branch: "main", session: "sess-0004" }),
      ]),
    );

    expect(works).toBe(4);
  });

  context("갈래 브랜치 둘의 앞 이름이 고른 기간 밖에만 있는 경우", () => {
    it("작업 화면처럼 앞 이름의 작업 하나로 센다", () => {
      const { works, lastWork } = countedOf(
        projectOf(
          [
            countAt(timeAt(18), { branch: "feature/cart--api" }),
            countAt(timeAt(19), { branch: "feature/cart--web" }),
          ],
          {
            branches: [
              "feature/cart",
              "feature/cart--api",
              "feature/cart--web",
            ],
          },
        ),
      );

      expect(works).toBe(1);
      expect(lastWork).toEqual({ kind: "branch", name: "feature/cart" });
    });
  });

  context("마지막 행동에 브랜치가 없고 그런 세션이 둘인 경우", () => {
    it("작업이 둘이고 마지막 작업은 브랜치 없이 한 일이다", () => {
      const { works, lastWork } = countedOf(
        projectOf([
          countAt(timeAt(18), { branch: null, session: "sess-0001" }),
          countAt(timeAt(19), { branch: null, session: "sess-0002" }),
        ]),
      );

      expect(works).toBe(2);
      expect(lastWork).toEqual({ kind: "no-branch" });
    });
  });

  it.each<[string, string, DashboardWork]>([
    ["기준 브랜치", "main", { kind: "base" }],
    ["브랜치", "feature/search", { kind: "branch", name: "feature/search" }],
    [
      "갈래 브랜치",
      "feature/cart--api",
      { kind: "branch", name: "feature/cart" },
    ],
  ])("가장 늦게 한 작업을 낸다: %s", (_name, branch, lastWork) => {
    const calls = projectOf([
      countAt(timeAt(19, 10), { branch }),
      countAt(timeAt(18, 10), { branch: "feature/cart" }),
    ]);

    expect(countedOf(calls).lastWork).toEqual(lastWork);
  });

  context("고른 기간에 행동이 없는 경우", () => {
    it("수 대신 까닭을 내고, 마지막 행동의 때는 그대로 낸다", () => {
      const lastMs = timeAt(2, 16, 40);

      expect(buildProjectActions(projectOf([], { lastMs }), WEEK)).toEqual({
        lastActionAt: { value: new Date(lastMs).toISOString() },
        actions: { none: "no-record" },
      });
      expect(buildProjectActions(projectOf([]), WEEK)).toEqual({
        lastActionAt: { none: "no-record" },
        actions: { none: "no-record" },
      });
    });
  });

  context("세션 기록을 세지 못한 경우", () => {
    it("기록이 없는 것과 가르고, 못 읽은 기록의 수를 낸다", () => {
      const actionsWith = (missing: ProjectCalls["missing"]) =>
        buildProjectActions(projectOf([], { missing }), WEEK).actions;

      expect(actionsWith({ none: "counting" })).toEqual({ none: "counting" });
      expect(actionsWith({ none: "unreadable", files: 2 })).toEqual({
        none: "unreadable",
        files: 2,
      });
    });
  });
});

describe("칸이 시작하는 때", () => {
  it("하루는 시간마다, 7일은 시간마다, 30일은 날마다이고 끝 날에 끝난다", () => {
    const startsOf = (days: PeriodDays) => slotStartsOf(LAST_DAY, days);

    expect(PERIODS.map((days) => startsOf(days).length)).toEqual([24, 168, 30]);
    expect(PERIODS.map((days) => startsOf(days)[0])).toEqual([
      timeAt(19),
      timeAt(13),
      new Date(2026, 10, 20).getTime(),
    ]);
    expect(PERIODS.map((days) => startsOf(days).at(-1))).toEqual([
      timeAt(19, 23),
      timeAt(19, 23),
      timeAt(19),
    ]);
  });
});

describe("프로젝트를 모두 더한 행동", () => {
  const shop = projectOf([
    countAt(timeAt(19, 9), { calls: 4 }),
    countAt(timeAt(19, 21), { calls: 2 }),
  ]);
  const notes = projectOf([countAt(timeAt(19, 9, 15), { calls: 3 })], {
    key: "sample-notes",
  });
  const totalOf = (calls: ProjectCalls[], days: PeriodDays) =>
    sumActions(
      calls.map((each) =>
        buildProjectActions(each, { days, lastDay: LAST_DAY }),
      ),
      days === 7 ? 24 : 1,
    );

  it("막대가 24 · 7 · 30개이고 그 합이 프로젝트마다의 행동을 더한 것과 같다", () => {
    for (const [days, bars] of [
      [1, 24],
      [7, 7],
      [30, 30],
    ] as const) {
      const total = totalOf([shop, notes], days);
      if (!Array.isArray(total.bars)) throw new Error("막대가 없다");

      expect(total.bars).toHaveLength(bars);
      expect(sum(total.bars)).toBe(9);
      expect(total.worked).toEqual({ value: 2, added: 2, unread: 0 });
    }
  });

  context("못 읽은 프로젝트와 기록이 없는 프로젝트가 섞인 경우", () => {
    it("둘을 작업한 프로젝트에서 빼고, 못 읽은 것의 수를 따로 낸다", () => {
      const unread = projectOf([], {
        missing: { none: "unreadable", files: 1 },
      });

      expect(totalOf([shop, unread, projectOf([])], 7)).toEqual({
        worked: { value: 1, added: 3, unread: 1 },
        bars: [0, 0, 0, 0, 0, 0, 6],
      });
    });
  });

  context("하나라도 집계 중인 경우", () => {
    it("적은 수를 내지 않고 집계 중이라고 낸다", () => {
      const counting = projectOf([], { missing: { none: "counting" } });

      expect(totalOf([shop, counting], 7)).toEqual({
        worked: { none: "counting" },
        bars: { none: "counting" },
      });
    });
  });
});
