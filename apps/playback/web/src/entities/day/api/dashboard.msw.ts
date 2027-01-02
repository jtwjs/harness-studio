import { http, HttpResponse } from "msw/http";

import type { DashboardResponse, PeriodDays } from "@/shared/api";

type DashboardProject = DashboardResponse["projects"][number];

/** 기록을 읽은 날이다. 답의 기간은 이날에 끝난다. */
const TODAY = "2026-12-02";
const PATH = "/api/dashboard";

/** 이 컴퓨터의 시간대로 그때다. `dayOffset`은 `day`에서 며칠 뒤인지다. */
const at = (day: string, dayOffset = 0, hour = 0) => {
  const date = new Date(`${day}T00:00:00`);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour);

  return date.toISOString();
};

const dayAfter = (day: string, dayOffset: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + dayOffset);

  return date.toISOString().slice(0, 10);
};

const slotStartsOf = (days: PeriodDays, firstDay: string) =>
  days === 30
    ? Array.from({ length: 30 }, (_, index) => at(firstDay, index))
    : Array.from({ length: days * 24 }, (_, index) =>
        at(firstDay, Math.floor(index / 24), index % 24),
      );

/** 마지막 칸에만 행동이 있다. */
const slotsOf = (days: PeriodDays, actions: number) => {
  const slots = Array.from({ length: days === 30 ? 30 : days * 24 }, () => 0);

  return slots.with(-1, actions);
};

/** 행동 120개와 판정 10개가 있는 프로젝트다. */
const shopOf = (days: PeriodDays, lastDay: string): DashboardProject => ({
  key: "sample-shop",
  name: "sample-shop",
  colorIndex: 0,
  lastActionAt: { value: at(lastDay, 0, 13) },
  actions: {
    slots: slotsOf(days, 120),
    activeDays: 1,
    works: 3,
    sessions: 2,
    lastWork: { kind: "work", name: "feature/cart-total" },
    lastDay,
  },
  verdicts: {
    kept: 9,
    violated: 1,
    mostViolated: { rule: "sample-rule-1", violated: 1 },
  },
});

/** 행동 7개와 판정 4개가 있는 프로젝트다. */
const notesOf = (days: PeriodDays, lastDay: string): DashboardProject => ({
  key: "sample-notes",
  name: "sample-notes",
  colorIndex: 1,
  lastActionAt: { value: at(lastDay, 0, 9) },
  actions: {
    slots: slotsOf(days, 7),
    activeDays: 1,
    works: 0,
    sessions: 1,
    lastWork: { kind: "base" },
    lastDay,
  },
  verdicts: {
    kept: 3,
    violated: 1,
    mostViolated: { rule: "sample-rule-2", violated: 1 },
  },
});

/** 세션 기록도 판정도 없는 프로젝트다. */
const EMPTY: DashboardProject = {
  key: "sample-empty",
  name: "sample-empty",
  colorIndex: 2,
  lastActionAt: { none: "no-record" },
  actions: { none: "no-record" },
  verdicts: { none: "no-record" },
};

/** 둘은 행동과 판정이 있고 하나는 기록이 없다. */
export const dashboardOf = (
  days: PeriodDays,
  lastDay = TODAY,
): DashboardResponse => {
  const firstDay = dayAfter(lastDay, 1 - days);
  const bars = days === 1 ? 24 : days;

  return {
    days,
    firstDay,
    lastDay,
    firstActionAt: at("2026-11-02"),
    firstVerdictAt: at("2026-11-02"),
    slotStarts: slotStartsOf(days, firstDay),
    slotsPerBar: days === 7 ? 24 : 1,
    projects: [shopOf(days, lastDay), notesOf(days, lastDay), EMPTY],
    totals: {
      worked: { value: 2, added: 3, unread: 0 },
      bars: Array.from({ length: bars }, () => 0).with(-1, 127),
      judged: { value: 12, listed: 20 },
      verdicts: { kept: 12, violated: 2, projects: 2 },
    },
    measured: {
      from: at("2026-11-02"),
      to: at(lastDay, 0, 13),
      readAt: at(TODAY, 0, 14),
    },
  };
};

const periodIn = (request: Request) => {
  const query = new URL(request.url).searchParams;
  const days = ([1, 7, 30] as const).find(
    (each) => String(each) === (query.get("days") ?? "7"),
  );

  return { days, lastDay: query.get("lastDay") ?? undefined };
};

export const dashboardHandlers = {
  /** 물은 기간마다 `next`가 주는 답이다. */
  every: (
    next: (days: PeriodDays, lastDay?: string) => DashboardResponse = (
      days,
      lastDay,
    ) => dashboardOf(days, lastDay),
  ) =>
    http.get(PATH, ({ request }) => {
      const { days, lastDay } = periodIn(request);

      return days === undefined
        ? HttpResponse.json({ error: "bad-request" }, { status: 400 })
        : HttpResponse.json(next(days, lastDay));
    }),
  /** `released`가 끝날 때까지 그 기간의 답만 하지 않는다. */
  held: (
    released: Promise<void>,
    held: PeriodDays,
    onAsked: () => void = () => {},
  ) =>
    http.get(PATH, async ({ request }) => {
      const { days, lastDay } = periodIn(request);
      if (days !== held) return undefined;
      onAsked();
      await released;

      return HttpResponse.json(dashboardOf(days, lastDay));
    }),
  /** 서버가 한 번 답하지 않는다. */
  silent: () => http.get(PATH, () => HttpResponse.error(), { once: true }),
  /** 세션 기록의 폴더를 한 번 못 읽는다. */
  unreadable: () =>
    http.get(
      PATH,
      () => HttpResponse.json({ error: "unreadable" }, { status: 500 }),
      { once: true },
    ),
};
