import { http, HttpResponse } from "msw/http";

import type {
  ActionSourceResponse,
  ActivityResponse,
  Count,
  DayAction,
  DayResponse,
  FoundProjectsResponse,
  ProjectsResponse,
  SessionPlacesResponse,
  WorkStagesResponse,
} from "@/shared/api";

const PROJECT = "sample-shop";
const DAY = "2026-12-01";
const START_MS = Date.parse(`${DAY}T09:30:00+09:00`);

const LIST = "work-list";
const CART = "work-cart";
const SESSION = "work-session";

/** 첫 행동부터 지난 시간(`"6:20"`은 6분 20초)을 때로 바꾼다. */
const at = (elapsed: string) => {
  const [minutes = 0, seconds = 0] = elapsed.split(":").map(Number);

  return new Date(START_MS + (minutes * 60 + seconds) * 1000).toISOString();
};

const action = (
  call: string,
  [start, end]: [start: string, end: string | null],
  [tool, targetName]: [tool: string, targetName: string | null],
  rest: Pick<DayAction, "work" | "agent" | "stage"> & Partial<DayAction>,
): DayAction => ({
  call,
  delegated: null,
  message: `msg-${call}`,
  startedAt: at(start),
  endedAt: end && at(end),
  failed: false,
  waitedForUser: false,
  tool,
  targetName,
  stageSource: "record",
  blocks: [],
  nextCall: null,
  made: [],
  ...rest,
});

const list = { work: LIST, agent: "sess-list" };
const helper = {
  work: LIST,
  agent: "agent-list-review",
  delegated: { by: "list-11" },
  stage: "review",
  stageSource: "delegated",
} as const;
const cart = { work: CART, agent: "sess-cart" };
const session = {
  work: SESSION,
  agent: "sess-notes",
  stage: "unknown",
  stageSource: "none",
} as const;

export const sampleProjects: ProjectsResponse = {
  projects: [
    {
      key: PROJECT,
      name: "sample-shop",
      short: "SS",
      colorIndex: 0,
      lastDay: DAY,
    },
    {
      key: "sample-notes",
      name: "sample-notes",
      short: "SN",
      colorIndex: 1,
      lastDay: "2026-11-28",
    },
    {
      key: "sample-empty",
      name: "sample-empty",
      short: "SE",
      colorIndex: 2,
      lastDay: null,
    },
  ],
  measured: {
    from: "2026-11-02T00:10:00.000Z",
    to: at("31:00"),
    readAt: at("31:30"),
  },
};

/** 둘은 추가했고, 추가하지 않은 둘 가운데 하나만 최근 7일에 기록이 있다. */
export const sampleFound: FoundProjectsResponse = {
  projects: [
    {
      key: PROJECT,
      name: "sample-shop",
      short: "SS",
      sessions: 61,
      folder: "~/work/sample-shop",
      lastDay: DAY,
      isAdded: true,
    },
    {
      key: "sample-notes",
      name: "sample-notes",
      short: "SN",
      sessions: 20,
      folder: "~/work/sample-notes",
      lastDay: "2026-11-28",
      isAdded: true,
    },
    {
      key: "sample-recipe",
      name: "sample-recipe",
      short: "SR",
      sessions: 9,
      folder: "~/play/sample-recipe",
      lastDay: "2026-11-25",
      isAdded: false,
    },
    {
      key: "sample-old",
      name: "sample-old",
      short: "SO",
      sessions: 4,
      folder: "~/work/sample-old",
      lastDay: "2026-11-24",
      isAdded: false,
    },
  ],
  unknownSessions: 12,
  measured: sampleProjects.measured,
};

// 어느 네모도 없는 6분 20초는 18:40부터 25:00까지다. 앞 네모는 5분에서 잘린다.
export const sampleDay: DayResponse = {
  project: PROJECT,
  day: DAY,
  hasStageRecord: true,
  works: [
    {
      key: LIST,
      name: "목록에 거르기 더하기",
      nameFrom: "title",
      kind: "work",
      continuesBefore: false,
      continuesAfter: false,
      drifted: true,
      unreadAgentFiles: 0,
      running: false,
    },
    {
      key: CART,
      name: "shop-cart-total",
      nameFrom: "track",
      kind: "work",
      continuesBefore: true,
      continuesAfter: true,
      drifted: false,
      unreadAgentFiles: 1,
      running: false,
    },
    {
      key: SESSION,
      name: "sess-notes",
      nameFrom: "session",
      kind: "session",
      continuesBefore: false,
      continuesAfter: false,
      drifted: false,
      unreadAgentFiles: 0,
      running: false,
    },
  ],
  actions: [
    action("list-01", ["0:05", "0:07"], ["Read", "PRD.md"], {
      ...list,
      stage: "design",
      message: "msg-list-read",
    }),
    action("list-02", ["0:05", "0:08"], ["Grep", null], {
      ...list,
      stage: "design",
      message: "msg-list-read",
    }),
    action("cart-help-01", ["0:20", "0:24"], ["Read", "cart.test.ts"], {
      ...cart,
      agent: "agent-cart-yesterday",
      delegated: { by: "cart-yesterday" },
      stage: "review",
      stageSource: "delegated",
    }),
    action("list-03", ["0:40", "1:10"], ["Write", "DESIGN.md"], {
      ...list,
      stage: "design",
    }),
    action("cart-01", ["1:20", "1:22"], ["Read", "cart.ts"], {
      ...cart,
      stage: "implement",
    }),
    action("list-04", ["2:00", "2:15"], ["Write", "step1.md"], {
      ...list,
      stage: "plan",
    }),
    action("cart-02", ["2:10", "2:18"], ["Edit", "cart.ts"], {
      ...cart,
      stage: "implement",
    }),
    action("list-05", ["3:00", "3:02"], ["Read", "list.tsx"], {
      ...list,
      stage: "plan",
      stageSource: "carried",
    }),
    action("cart-03", ["3:10", "4:25"], ["Bash", null], {
      ...cart,
      stage: "implement",
      failed: true,
    }),
    action("list-06", ["4:00", "4:12"], ["Edit", "list.tsx"], {
      ...list,
      stage: "implement",
    }),
    action("cart-04", ["4:50", "5:00"], ["Edit", "cart.test.ts"], {
      ...cart,
      stage: "implement",
    }),
    action("list-07", ["5:00", "5:09"], ["Edit", "filter.ts"], {
      ...list,
      stage: "implement",
    }),
    action("list-ask", ["5:20", "6:10"], ["AskUserQuestion", null], {
      ...list,
      stage: "implement",
      waitedForUser: true,
    }),
    action("cart-help-02", ["5:30", "5:36"], ["Grep", null], {
      ...cart,
      agent: "agent-cart-unknown",
      delegated: { by: null },
      stage: "review",
      stageSource: "delegated",
    }),
    action("list-08", ["6:20", "6:21"], ["Bash", null], {
      ...list,
      stage: "implement",
      failed: true,
      blocks: [{ hook: "sample-commit-guard", again: false }],
      nextCall: "list-09",
    }),
    action("list-09", ["6:50", "6:51"], ["Bash", null], {
      ...list,
      stage: "implement",
      failed: true,
      blocks: [{ hook: "sample-commit-guard", again: true }],
      nextCall: "list-10",
    }),
    action("cart-05", ["7:00", "8:10"], ["Bash", null], {
      ...cart,
      stage: "implement",
    }),
    action("list-10", ["8:05", "8:08"], ["Bash", null], {
      ...list,
      stage: "implement",
    }),
    action("list-11", ["9:00", "13:30"], ["Agent", null], {
      ...list,
      stage: "review",
    }),
    action("help-01", ["9:10", "9:12"], ["Read", "list.tsx"], {
      ...helper,
      message: "msg-help-read",
    }),
    action("help-02", ["9:10", "9:13"], ["Read", "filter.ts"], {
      ...helper,
      message: "msg-help-read",
    }),
    action("help-03", ["10:00", "10:03"], ["Grep", null], helper),
    action("cart-06", ["10:30", "10:42"], ["Edit", "cart.ts"], {
      ...cart,
      stage: "implement",
      stageSource: "carried",
    }),
    action("help-04", ["11:20", "12:40"], ["Bash", null], helper),
    action("list-12", ["13:40", "14:00"], ["Edit", "list.tsx"], {
      ...list,
      stage: "review",
    }),
    action("note-01", ["25:00", "25:02"], ["Glob", null], session),
    action("note-02", ["25:30", "25:45"], ["WebFetch", null], session),
    action("list-13", ["26:00", "26:20"], ["Write", "retro.md"], {
      ...list,
      stage: "retro",
    }),
    action("cart-07", ["27:00", "27:04"], ["Read", "total.ts"], {
      ...cart,
      stage: "outside",
    }),
    action("note-03", ["28:00", "28:06"], ["Edit", "notes.md"], session),
    action("list-14", ["29:00", "29:05"], ["Bash", null], {
      ...list,
      stage: "wrap-up",
    }),
    action("list-15", ["29:30", "29:52"], ["Bash", null], {
      ...list,
      stage: "wrap-up",
    }),
    action("cart-08", ["30:40", null], ["Bash", null], {
      ...cart,
      stage: "review",
    }),
  ],
  instructions: [
    { work: LIST, at: at("0:00") },
    { work: CART, at: at("1:15") },
    { work: LIST, at: at("7:30") },
    { work: SESSION, at: at("24:55") },
  ],
  unreadAgentFiles: 1,
  violations: [],
  checks: [],
  measured: { from: at("0:00"), to: at("31:00"), readAt: at("31:30") },
};

export const samplePlaces: SessionPlacesResponse = {
  guessed: [{ project: PROJECT, sessions: 12 }],
  unknown: { sessions: 3 },
  measured: sampleProjects.measured,
};

const NO_RECORD: Count = { none: "no-record" };
const counted = (value: number): Count => ({ value });

const FIRST_COUNTED_DAY = "2026-11-05";
const DAY_COUNTS: [day: string, actions: Count, blocks: Count][] = [
  ["2026-11-02", NO_RECORD, NO_RECORD],
  ["2026-11-03", NO_RECORD, NO_RECORD],
  ["2026-11-04", NO_RECORD, NO_RECORD],
  [FIRST_COUNTED_DAY, counted(30), NO_RECORD],
  ["2026-11-06", counted(84), NO_RECORD],
  ["2026-11-07", counted(0), NO_RECORD],
  ["2026-11-08", counted(0), counted(0)],
  ["2026-11-09", counted(126), counted(2)],
  ["2026-11-10", counted(212), counted(5)],
  ["2026-11-11", counted(98), counted(0)],
  ["2026-11-12", counted(305), counted(7)],
  ["2026-11-13", counted(174), counted(3)],
  ["2026-11-14", counted(0), counted(0)],
  ["2026-11-15", counted(22), counted(0)],
  ["2026-11-16", counted(260), counted(4)],
  ["2026-11-17", counted(341), counted(11)],
  ["2026-11-18", counted(188), counted(1)],
  ["2026-11-19", counted(145), counted(2)],
  ["2026-11-20", counted(412), counted(9)],
  ["2026-11-21", counted(0), counted(0)],
  ["2026-11-22", counted(0), counted(0)],
  ["2026-11-23", counted(230), counted(6)],
  ["2026-11-24", counted(67), counted(0)],
  ["2026-11-25", counted(318), counted(8)],
  ["2026-11-26", counted(156), counted(2)],
  ["2026-11-27", counted(279), counted(5)],
  ["2026-11-28", counted(41), counted(0)],
  ["2026-11-29", counted(0), counted(0)],
  ["2026-11-30", counted(203), counted(3)],
  [DAY, counted(sampleDay.actions.length), counted(2)],
];

export const sampleActivity: ActivityResponse = {
  project: PROJECT,
  firstDay: FIRST_COUNTED_DAY,
  days: DAY_COUNTS.map(([day, actions, blocks]) => ({ day, actions, blocks })),
  measured: sampleProjects.measured,
};

/** 장바구니 작업이 사흘에 걸쳤다. */
export const sampleStages: WorkStagesResponse = {
  project: PROJECT,
  work: CART,
  days: [
    {
      day: "2026-11-30",
      startedAt: "2026-11-30T07:10:00.000Z",
      endedAt: "2026-11-30T09:40:00.000Z",
    },
    { day: DAY, startedAt: at("0:20"), endedAt: at("30:40") },
    {
      day: "2026-12-02",
      startedAt: "2026-12-02T01:10:00.000Z",
      endedAt: "2026-12-02T01:40:00.000Z",
    },
  ],
  starts: [
    {
      stage: "design",
      at: "2026-11-30T07:10:00.000Z",
      todo: "합계를 어디서 셀지 정한다",
      why: "두 화면의 합계가 달랐다",
    },
    {
      stage: "implement",
      at: "2026-11-30T08:20:00.000Z",
      todo: "할 일 없음",
      why: "이유 없음",
    },
    {
      stage: "design",
      at: at("1:00"),
      todo: "합계를 서버에서 센다",
      why: "화면마다 따로 세면 어긋난다",
    },
    { stage: "review", at: at("26:00"), todo: "가림", why: "끝을 본다" },
  ],
  measured: sampleDay.measured,
};

const daysBefore = (day: string, days: number) =>
  new Date(Date.parse(day) - days * 24 * 60 * 60_000)
    .toISOString()
    .slice(0, 10);

const unreadable = () =>
  HttpResponse.json({ error: "unreadable" }, { status: 500 });
const ONCE = { once: true };
const listUnreadable = () =>
  HttpResponse.json({ error: "projects-unreadable" }, { status: 500 });

export const dayHandlers = {
  failedProjects: () => http.get("/api/projects", unreadable),
  /** 한 번만 답하지 않는다. */
  silentProjects: () =>
    http.get("/api/projects", () => HttpResponse.error(), ONCE),
  /** `released`가 끝날 때까지 답하지 않는다. */
  heldProjects: (released: Promise<void>, response: ProjectsResponse) =>
    http.get("/api/projects", async () => {
      await released;

      return HttpResponse.json(response);
    }),
  /** 한 번만 실패한다. */
  failedPlaces: () => http.get("/api/session-places", unreadable, ONCE),
  failedActivity: () =>
    http.get("/api/projects/:project/activity/:day", unreadable),
  /** 한 번만 실패한다. */
  failedStages: (project: string, work: string) =>
    http.get(
      `/api/projects/${encodeURIComponent(project)}/works/${encodeURIComponent(work)}/stages`,
      unreadable,
      ONCE,
    ),
  /** 한 번만 실패한다. */
  failedActionSource: (call: string) =>
    http.get(
      `/api/actions/${encodeURIComponent(call)}/source`,
      unreadable,
      ONCE,
    ),
  heldActionSource: (released: Promise<void>, response: ActionSourceResponse) =>
    http.get(
      `/api/actions/${encodeURIComponent(response.call)}/source`,
      async () => {
        await released;

        return HttpResponse.json(response);
      },
    ),
  /** 끝까지 답하지 않는다. */
  silentActionSource: (call: string) =>
    http.get(
      `/api/actions/${encodeURIComponent(call)}/source`,
      () => new Promise<never>(() => undefined),
    ),
  projects: (response: ProjectsResponse, onAsk = () => {}) =>
    http.get("/api/projects", () => {
      onAsk();

      return HttpResponse.json(response);
    }),
  found: (response: FoundProjectsResponse) =>
    http.get("/api/projects/found", () => HttpResponse.json(response)),
  /** 한 번만 실패한다. */
  failedFound: () => http.get("/api/projects/found", unreadable, ONCE),
  /** `released`가 끝나면 앞서 넣은 핸들러가 답한다. */
  heldFound: (released: Promise<void>) =>
    http.get("/api/projects/found", () => released),
  /** 추가한 목록과 찾은 목록의 답을, 부를 때마다 `next`가 주는 것으로 만든다. */
  changingLists: (next: () => Promise<FoundProjectsResponse>) => [
    http.get("/api/projects", async () => {
      const { projects, measured } = await next();
      const added = projects.filter(({ isAdded }) => isAdded);

      return HttpResponse.json({
        projects: added.map(({ key, name, short, lastDay }, colorIndex) => ({
          key,
          name,
          short,
          colorIndex,
          lastDay,
        })),
        measured,
      });
    }),
    http.get("/api/projects/found", async () =>
      HttpResponse.json(await next()),
    ),
  ],
  failedLists: () => [
    http.get("/api/projects", unreadable),
    http.get("/api/projects/found", unreadable),
  ],
  /** 추가한 목록의 파일이 깨졌다. */
  brokenLists: () => [
    http.get("/api/projects", listUnreadable),
    http.get("/api/projects/found", listUnreadable),
  ],
  places: (response: SessionPlacesResponse) =>
    http.get("/api/session-places", () => HttpResponse.json(response)),
  day: (project: string, day: string, response: DayResponse) =>
    http.get(`/api/projects/${encodeURIComponent(project)}/days/${day}`, () =>
      HttpResponse.json(response),
    ),
  failedDay: (project: string, day: string) =>
    http.get(
      `/api/projects/${encodeURIComponent(project)}/days/${day}`,
      unreadable,
    ),
  /** 끝까지 답하지 않는다. */
  silentDay: (project: string, day: string) =>
    http.get(
      `/api/projects/${encodeURIComponent(project)}/days/${day}`,
      () => new Promise<never>(() => undefined),
    ),
  /** 부를 때마다 `next`가 주는 답을 보낸다. `null`이면 실패한다. */
  changingDay: (
    project: string,
    day: string,
    next: () => DayResponse | null | Promise<DayResponse | null>,
  ) =>
    http.get(
      `/api/projects/${encodeURIComponent(project)}/days/${day}`,
      async () => {
        const response = await next();

        return response ? HttpResponse.json(response) : unreadable();
      },
    ),
  /** 하루와 날마다의 수를 `wait`가 끝날 때까지 늦춘다. 그 뒤에는 앞서 넣은 핸들러가 답한다. */
  slowDays: (wait: () => Promise<void>) => [
    http.get("/api/projects/:project/days/:day", wait),
    http.get("/api/projects/:project/activity/:day", wait),
  ],
  /** 한 번만 붙잡는다. `released`가 끝나면 앞서 넣은 핸들러가 답한다. */
  heldActivity: (released: Promise<void>) =>
    http.get("/api/projects/:project/activity/:day", () => released, ONCE),
  /** 물은 날로 끝나는 수를 어느 프로젝트에나 준다. */
  everyActivity: (over: Partial<ActivityResponse> = {}) =>
    http.get<{ project: string; day: string }>(
      "/api/projects/:project/activity/:day",
      ({ params: { project, day } }) =>
        HttpResponse.json({
          ...sampleActivity,
          ...over,
          project,
          days: sampleActivity.days.map((counts, index, { length }) => ({
            ...counts,
            day: daysBefore(day, length - 1 - index),
          })),
        }),
    ),
  activity: (
    project: string,
    lastDay: string,
    response: ActivityResponse,
    onAsk = () => {},
  ) =>
    http.get(
      `/api/projects/${encodeURIComponent(project)}/activity/${lastDay}`,
      () => {
        onAsk();

        return HttpResponse.json(response);
      },
    ),
  workStages: (project: string, work: string, response: WorkStagesResponse) =>
    http.get(
      `/api/projects/${encodeURIComponent(project)}/works/${encodeURIComponent(work)}/stages`,
      () => HttpResponse.json(response),
    ),
  silentStages: () =>
    http.get(
      "/api/projects/:project/works/:work/stages",
      () => new Promise<never>(() => undefined),
    ),
  /** 하루에 끝났고 단계를 적은 줄이 없는 작업이다. */
  noStages: (onAsk = () => {}) =>
    http.get<{ project: string; work: string }>(
      "/api/projects/:project/works/:work/stages",
      ({ params: { project, work } }) => {
        onAsk();

        return HttpResponse.json({
          ...sampleStages,
          project,
          work,
          days: sampleStages.days.slice(1, 2),
          starts: [],
        });
      },
    ),
  everyActionSource: (
    action: ActionSourceResponse["action"],
    onAsk: (call: string) => void = () => {},
  ) =>
    http.get<{ call: string }>(
      "/api/actions/:call/source",
      ({ params: { call } }) => {
        onAsk(call);

        return HttpResponse.json({
          call,
          action,
          description: null,
          speech: null,
        } satisfies ActionSourceResponse);
      },
    ),
  actionSource: (response: ActionSourceResponse) =>
    http.get(`/api/actions/${encodeURIComponent(response.call)}/source`, () =>
      HttpResponse.json(response),
    ),
};
