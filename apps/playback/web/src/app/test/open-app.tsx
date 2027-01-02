import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Profiler } from "react";
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import {
  dayHandlers,
  sampleDay,
  sampleFound,
  sampleProjects,
} from "@/entities/day/api/day.msw.ts";
import { dashboardHandlers } from "@/entities/day/api/dashboard.msw.ts";
import { periodHandlers, samplePeriod } from "@/entities/day/api/period.msw.ts";
import { formatClockSeconds } from "@/entities/day";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type {
  DayResponse,
  SceneSourceResponse,
  StatusResponse,
} from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { render } from "@/shared/test/render.tsx";
import {
  hookDetail,
  HOOK_ROW,
  UNKNOWN_HOOK_ROW,
} from "@/shared/test/rule-samples.ts";

export const LAST_DAY = "2026-12-01";

export const DAY_BEFORE = "2026-11-30";

export const SHOP = "/p/sample-shop/timeline";

export const WORKS = "/p/sample-shop/works";

export const folder = (
  key: StatusResponse["folders"][number]["key"],
  state: StatusResponse["folders"][number]["state"] = "ok",
) => ({
  key,
  setting: `SAMPLE_${key.toUpperCase()}`,
  path: state === "unset" ? null : `/sample/${key}`,
  state,
});

export const status: StatusResponse = {
  folders: [
    folder("rule-log"),
    folder("hook-log"),
    folder("session-log"),
    folder("data"),
  ],
  reading: false,
  readAt: "2026-12-01T01:00:00.000Z",
  records: { known: 3, found: 3 },
  projectListFile: "/sample/data/projects.json",
  index: {
    state: "ready",
    readFiles: 0,
    totalFiles: 0,
    problem: null,
    projects: [],
  },
};

export const emptyDay = (project: string, day: string): DayResponse => ({
  ...sampleDay,
  project,
  day,
  works: [],
  actions: [],
  instructions: [],
  unreadAgentFiles: 0,
  violations: [],
});

export const serveEmptyDay = (project: string, day: string) =>
  dayHandlers.day(project, day, emptyDay(project, day));

export const piece = (text: string) => ({
  text,
  length: text.length,
  cut: false,
});

export const command = (text: string) => ({
  tool: "Bash",
  kind: "command" as const,
  command: piece(text),
});

export const filterEdit = {
  tool: "Edit",
  kind: "edit" as const,
  path: "src/filter.ts",
  before: piece("const all = rows"),
  after: piece("const some = rows.filter(isOpen)"),
};

export const firstSource: SceneSourceResponse = {
  call: "list-08",
  blocked: command("sample save --all"),
  said: piece("바꾼 파일을 하나씩 고른다"),
  next: command("sample save --every"),
  results: [],
  description: null,
  speech: null,
};

export const againSource: SceneSourceResponse = {
  call: "list-09",
  blocked: command("sample save --every"),
  said: piece("모두 고르는 말은 쓸 수 없다"),
  next: command("sample save filter.ts"),
  results: [],
  description: null,
  speech: null,
};

// 개발인지 빌드인지를 모듈을 읽을 때 정할 수도 있어, 열 때마다 새로 읽는다.
export const openAt = async (path: string, onRender = () => {}) => {
  window.history.replaceState(null, "", path);
  vi.resetModules();
  const { App } = await import("../app.tsx");
  const { AppProviders } = await import("../providers/app-providers.tsx");
  render(
    <Profiler id="app" onRender={onRender}>
      <App />
    </Profiler>,
    { wrapper: AppProviders },
  );
};

export const findScreen = (project: string) =>
  screen.findByRole("heading", { level: 1, name: project });

export const tabs = () =>
  within(screen.getByRole("navigation", { name: "화면" }))
    .getAllByRole("link")
    .map(({ textContent }) => textContent);

export const press = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name }));

export const findBoard = () =>
  screen.findByRole("region", { name: "타임라인", busy: false });

export const laneTexts = (board: HTMLElement) => {
  const [lanes] = within(board).getAllByRole("list");
  if (!lanes) throw new Error("단계 칸의 목록이 없다");

  return within(lanes)
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent.replaceAll(/\s/g, ""));
};

export const findFloor = async () =>
  within(await findBoard()).findByRole("group", { name: /^행동의 타임라인 / });

export const findBlock = async (call: string) =>
  within(await findFloor())
    .queryAllByRole("button")
    .find(({ id }) => id === `action-${call}`);

/** 타임라인에 초점이 있을 때 화면 낭독기가 읽는 행동의 이름이다. */
export const currentName = async () => {
  const id = (await findFloor()).getAttribute("aria-activedescendant");

  return id === null
    ? null
    : (document.getElementById(id)?.getAttribute("aria-label") ?? null);
};

export const pickWork = async (name: RegExp) => {
  await userEvent.click(
    await screen.findByRole("button", { name: /^작업 고르기/ }),
  );
  await userEvent.click(await screen.findByRole("menuitemradio", { name }));
};

export const centeredAt = (call: string) => {
  const action = sampleDay.actions.find((sample) => sample.call === call);
  if (!action) throw new Error(`견본에 ${call}이 없다`);

  return `at=${Date.parse(action.startedAt)}`;
};

export const secondsOf = (call: string) =>
  formatClockSeconds(Number(centeredAt(call).slice(3)));

export const findDetail = () =>
  screen.findByRole("complementary", { name: "상세" });

export const plainText = ({ textContent }: HTMLElement) =>
  textContent.replaceAll(/\s/g, "");

export const findStrip = () => screen.findByRole("slider", { name: "날짜" });

export const stripText = async () =>
  (await findStrip()).getAttribute("aria-valuetext");

export const pressOnStrip = async (keys: string) => {
  const strip = await findStrip();
  act(() => strip.focus());
  await userEvent.keyboard(keys);
};

/** 시험 환경에서는 띠의 왼쪽 끝이 0이다. */
export const pressStripAt = async (index: number) =>
  userEvent.pointer({
    keys: "[MouseLeft]",
    target: await findStrip(),
    coords: { clientX: index * 14 + 5, clientY: 12 },
  });

export const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

export const FLOOR_X = 1000;

/** 폭을 재는 모든 자리가 이 폭(px)이 된다. 앱을 열기 전에 부른다. */
export const stubWidths = (width: number) =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(
        private readonly onResize: (
          entries: { target: Element; contentRect: DOMRectInit }[],
        ) => void,
      ) {}
      observe(target: Element) {
        this.onResize([{ target, contentRect: { width, height: 600 } }]);
      }
      unobserve() {}
      disconnect() {}
    },
  );

export const searchValue = (name: string) =>
  new URLSearchParams(window.location.search).get(name);

/** 앱 전체를 띄우는 테스트 파일마다 맨 위에서 한 번 부른다. */
export const prepareApp = () => {
  // 앱의 모듈을 처음 읽는 시간이 첫 테스트의 시간에 들지 않게 한다.
  beforeAll(() => import("../app.tsx"), 60_000);

  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    stubWidths(FLOOR_X);
    server.use(
      ruleHandlers.status(status),
      ruleHandlers.detail("hook/:id", hookDetail(HOOK_ROW)),
      ruleHandlers.detail("hook-outside", hookDetail(UNKNOWN_HOOK_ROW)),
      ruleHandlers.detail("hook-unknown", hookDetail(UNKNOWN_HOOK_ROW)),
      dayHandlers.projects({
        ...sampleProjects,
        projects: sampleProjects.projects.toReversed(),
      }),
      dayHandlers.found(sampleFound),
      dayHandlers.day("sample-shop", LAST_DAY, sampleDay),
      serveEmptyDay("sample-shop", DAY_BEFORE),
      serveEmptyDay("sample-notes", "2026-11-28"),
      dayHandlers.everyActivity(),
      dashboardHandlers.every(),
      periodHandlers.period(samplePeriod),
      periodHandlers.period({ ...samplePeriod, days: 7 }),
      periodHandlers.everyPeriod(),
      dayHandlers.noStages(),
      dayHandlers.actionSource({
        call: "list-07",
        action: filterEdit,
        description: null,
        speech: null,
      }),
      dayHandlers.everyActionSource(command("sample run")),
      ruleHandlers.source("list-08", firstSource),
      ruleHandlers.source("list-09", againSource),
    );
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
};
