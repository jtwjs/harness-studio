import { http, HttpResponse } from "msw/http";

import type {
  PeriodDays,
  PeriodResponse,
  PeriodViolation,
  PeriodWork,
} from "@/shared/api";

const PROJECT = "sample-shop";
const DAY = "2026-12-01";

/** 이 컴퓨터의 시간대로 그날의 때다. */
const at = (clock: string, day = DAY) =>
  new Date(`${day}T${clock}:00`).toISOString();

const run = (
  hook: string,
  [call, ...clocks]: [call: string, ...clocks: string[]],
  end: PeriodWork["runs"][number]["end"] = "success",
): PeriodWork["runs"][number] => ({
  hook,
  tool: "Edit",
  blocks: clocks.map((clock, index) => ({
    call: index === 0 ? call : `${call}-${index + 1}`,
    at: at(clock),
    again: index > 0,
  })),
  end,
});

const violations = (count: number, clock: string): PeriodViolation[] =>
  Array.from({ length: count }, (_, index) => ({
    stage: "implement",
    at: at(clock),
    rule: `sample-rule-${index + 1}`,
  }));

const work = (
  key: string,
  [startedAt, endedAt]: [start: string, end: string],
  rest: Partial<PeriodWork> & Pick<PeriodWork, "name">,
): PeriodWork => ({
  key,
  nameFrom: "title",
  track: null,
  continuesBefore: false,
  continuesAfter: false,
  drifted: false,
  unreadAgentFiles: 0,
  state: "ended",
  startedAt: at(startedAt),
  endedAt: at(endedAt),
  calledDays: [DAY],
  actions: 12,
  instructions: 2,
  commits: 1,
  runs: [],
  violations: [],
  ...rest,
});

/** 어긋난 작업 둘, 막혔지만 어긋나지 않은 작업 셋, 막힘이 없는 작업 하나, 기준 브랜치에서 막힌 세션 둘이다. */
const works: PeriodWork[] = [
  work("work-list", ["09:30", "10:40"], {
    name: "목록에 거르기 더하기",
    track: "shop-list",
    continuesBefore: true,
    drifted: true,
    state: "merged",
    runs: [run("sample-guard", ["list-08", "09:42", "09:44", "09:46"])],
  }),
  work("work-cart", ["10:05", "11:50"], {
    name: "장바구니 합계 고치기",
    drifted: true,
    runs: [run("sample-guard", ["cart-03", "11:10"], "failure")],
    violations: violations(16, "11:20"),
  }),
  work("work-search", ["12:00", "12:30"], {
    name: "찾기 칸 넓히기",
    runs: [run("sample-format", ["search-02", "12:10"])],
  }),
  work("work-login", ["13:00", "13:40"], {
    name: "로그인 글 고치기",
    runs: [run("sample-format", ["login-04", "13:15"], "no-record")],
  }),
  work("work-order", ["14:00", "15:10"], {
    name: "주문 목록 나누기",
    runs: [
      run("sample-guard", ["order-05", "14:20"], "blocked-other"),
      run("sample-format", ["order-06", "14:21"]),
    ],
  }),
  work("work-notes", ["16:00", "16:20"], {
    name: "쓰는 법 적기",
    state: "running",
    continuesAfter: true,
  }),
];

export const samplePeriod: PeriodResponse = {
  project: PROJECT,
  days: 1,
  lastDay: DAY,
  recordedFrom: {
    blocks: at("09:00", "2026-11-01"),
    violations: at("09:00", "2026-11-01"),
  },
  works,
  base: {
    sessions: 2,
    actions: 9,
    runs: [
      run("sample-guard", ["base-01", "17:05"]),
      run("sample-guard", ["base-02", "18:05"]),
    ],
    violations: [],
  },
  unknownViolations: [],
  measured: {
    from: at("09:00", "2026-11-01"),
    to: at("18:05"),
    readAt: at("19:00"),
  },
};

export const emptyPeriod = (
  project: string,
  days: PeriodDays,
  lastDay: string,
): PeriodResponse => ({
  ...samplePeriod,
  project,
  days,
  lastDay,
  works: [],
  base: { sessions: 0, actions: 0, runs: [], violations: [] },
});

const pathOf = (project: string, days: PeriodDays, lastDay: string) =>
  `/api/projects/${encodeURIComponent(project)}/periods/${days}/${lastDay}`;

export const periodHandlers = {
  period: (response: PeriodResponse) =>
    http.get(pathOf(response.project, response.days, response.lastDay), () =>
      HttpResponse.json(response),
    ),
  /** 어느 프로젝트와 기간이나 비어 있다. */
  everyPeriod: () =>
    http.get<{ project: string; days: string; lastDay: string }>(
      "/api/projects/:project/periods/:days/:lastDay",
      ({ params: { project, days, lastDay } }) => {
        const period = ([1, 7, 30] as const).find(
          (each) => String(each) === days,
        );

        return period === undefined
          ? HttpResponse.json({ error: "bad-request" }, { status: 400 })
          : HttpResponse.json(emptyPeriod(project, period, lastDay));
      },
    ),
  failedPeriod: (project: string, days: PeriodDays, lastDay: string) =>
    http.get(pathOf(project, days, lastDay), () =>
      HttpResponse.json({ error: "unreadable" }, { status: 500 }),
    ),
  /** 끝까지 답하지 않는다. */
  silentPeriod: (project: string, days: PeriodDays, lastDay: string) =>
    http.get(
      pathOf(project, days, lastDay),
      () => new Promise<never>(() => undefined),
    ),
};
