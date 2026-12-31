import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { Profiler } from "react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  dayHandlers,
  sampleActivity,
  sampleDay,
  samplePlaces,
  sampleProjects,
  sampleStages,
} from "@/entities/day/api/day.msw.ts";
import { periodHandlers, samplePeriod } from "@/entities/day/api/period.msw.ts";
import { formatClock, formatClockSeconds, formatMoment } from "@/entities/day";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type {
  DayResponse,
  PeriodResponse,
  SceneSourceResponse,
  StatusResponse,
  WorkStagesResponse,
} from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import { render } from "@/shared/test/render.tsx";

const PARTS_PAGE = "부품";
const LAST_DAY = "2026-12-01";
const DAY_BEFORE = "2026-11-30";
const SHOP = "/p/sample-shop/timeline";
const NOTES = "/p/sample-notes/timeline";
const WORKS = "/p/sample-shop/works";

const folder = (
  key: StatusResponse["folders"][number]["key"],
  state: StatusResponse["folders"][number]["state"] = "ok",
) => ({
  key,
  setting: `SAMPLE_${key.toUpperCase()}`,
  path: state === "unset" ? null : `/sample/${key}`,
  state,
});
const localIso = (text: string) => new Date(text).toISOString();
const EARLY_NAME = "기록 전에 끝난 작업";
/** 막음과 판정의 기록이 09:00에 시작됐고, 그 앞에 끝난 작업과 걸친 작업이 하나씩 있다. */
const lateRecorded = (days: PeriodResponse["days"]): PeriodResponse => ({
  ...samplePeriod,
  days,
  recordedFrom: {
    blocks: localIso("2026-12-01T09:00:00"),
    violations: localIso("2026-12-01T09:00:00"),
  },
  works: [
    ...samplePeriod.works.slice(-1).map((work) => ({
      ...work,
      key: "work-early",
      name: EARLY_NAME,
      state: "ended" as const,
      startedAt: localIso("2026-12-01T08:00:00"),
      endedAt: localIso("2026-12-01T08:20:00"),
    })),
    ...samplePeriod.works.map((work) =>
      work.key === "work-list"
        ? { ...work, startedAt: localIso("2026-12-01T08:50:00") }
        : work,
    ),
  ],
});

const status: StatusResponse = {
  folders: [
    folder("rule-log"),
    folder("hook-log"),
    folder("session-log"),
    folder("data"),
  ],
  brokenLines: 0,
  unreadKinds: [],
  widerHookLines: 0,
  outsideHookLines: { project: 0, gate: 0, other: 0 },
  undividedLines: 0,
  unreadableRepos: [],
  offListHooks: [],
  unreadableFiles: [],
  reading: false,
  readAt: "2026-12-01T01:00:00.000Z",
  records: { known: 3, found: 3 },
  index: { state: "ready", readFiles: 0, totalFiles: 0, problem: null },
};

const emptyDay = (project: string, day: string): DayResponse => ({
  ...sampleDay,
  project,
  day,
  works: [],
  actions: [],
  instructions: [],
  unreadAgentFiles: 0,
  violations: [],
});
const serveEmptyDay = (project: string, day: string) =>
  dayHandlers.day(project, day, emptyDay(project, day));

const piece = (text: string) => ({ text, length: text.length, cut: false });
const command = (text: string) => ({
  tool: "Bash",
  kind: "command" as const,
  command: piece(text),
});
const firstSource: SceneSourceResponse = {
  call: "list-08",
  blocked: command("sample save --all"),
  said: piece("바꾼 파일을 하나씩 고른다"),
  next: command("sample save --every"),
  results: [],
};
const againSource: SceneSourceResponse = {
  call: "list-09",
  blocked: command("sample save --every"),
  said: piece("모두 고르는 말은 쓸 수 없다"),
  next: command("sample save filter.ts"),
  results: [],
};

// 개발인지 빌드인지를 모듈을 읽을 때 정할 수도 있어, 열 때마다 새로 읽는다.
const openAt = async (path: string, onRender = () => {}) => {
  window.history.replaceState(null, "", path);
  vi.resetModules();
  const { App } = await import("./app.tsx");
  render(
    <Profiler id="app" onRender={onRender}>
      <App />
    </Profiler>,
  );
};

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const afterMicrotasks = async (count: number) => {
  for (let left = count; left > 0; left -= 1) await Promise.resolve();
};

/** 그리기가 끝없이 이어지면 이벤트 루프가 돌지 않아 테스트의 제한 시간이 걸리지 않는다. 그래서 수로 끊는다. */
const countCommits = () => {
  let commits: number | null = null;

  return {
    start: () => {
      commits = 0;
    },
    onRender: () => {
      if (commits === null) return;

      commits += 1;
      if (commits > 100) {
        commits = null;
        throw new Error("다시 시도한 뒤 100번 넘게 그렸다");
      }
    },
  };
};

const findScreen = (project: string) =>
  screen.findByRole("heading", { level: 1, name: project });
const tabs = () =>
  within(screen.getByRole("navigation", { name: "화면" }))
    .getAllByRole("link")
    .map(({ textContent }) => textContent);
const press = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name }));
const openFolders = async () => {
  await findScreen("sample-shop");
  await press("읽은 폴더 3개");

  return screen.findByRole("dialog", { name: "읽은 폴더 3개" });
};
const findBoard = () =>
  screen.findByRole("region", { name: "타임라인", busy: false });
const laneTexts = (board: HTMLElement) => {
  const [lanes] = within(board).getAllByRole("list");
  if (!lanes) throw new Error("단계 칸의 목록이 없다");

  return within(lanes)
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent.replaceAll(/\s/g, ""));
};
const findFloor = async () =>
  within(await findBoard()).findByRole("group", { name: /^행동의 타임라인 / });
const findBlock = async (call: string) =>
  within(await findFloor())
    .queryAllByRole("button")
    .find(({ id }) => id === `action-${call}`);
/** 타임라인에 초점이 있을 때 화면 낭독기가 읽는 행동의 이름이다. */
const currentName = async () => {
  const id = (await findFloor()).getAttribute("aria-activedescendant");

  return id === null
    ? null
    : (document.getElementById(id)?.getAttribute("aria-label") ?? null);
};
const pickWork = async (name: RegExp) => {
  await userEvent.click(
    await screen.findByRole("button", { name: /^작업 고르기/ }),
  );
  await userEvent.click(await screen.findByRole("menuitemradio", { name }));
};
const groupText = (name: string) =>
  screen.getByRole("group", { name }).textContent.replaceAll(/\s/g, "");
const centeredAt = (call: string) => {
  const action = sampleDay.actions.find((sample) => sample.call === call);
  if (!action) throw new Error(`견본에 ${call}이 없다`);

  return `at=${Date.parse(action.startedAt)}`;
};
const secondsOf = (call: string) =>
  formatClockSeconds(Number(centeredAt(call).slice(3)));
const findDetail = () => screen.findByRole("complementary", { name: "상세" });
const plainText = ({ textContent }: HTMLElement) =>
  textContent.replaceAll(/\s/g, "");
const openDetail = async (call: string) => {
  cleanup();
  await openAt(`${SHOP}?work=all&action=${call}`);
  const detail = await findDetail();
  await within(detail).findByRole("button", { name: "닫기" });

  return detail;
};
const findStrip = () => screen.findByRole("slider", { name: "날짜" });
const stripText = async () =>
  (await findStrip()).getAttribute("aria-valuetext");
const pressOnStrip = async (keys: string) => {
  const strip = await findStrip();
  act(() => strip.focus());
  await userEvent.keyboard(keys);
};
/** 시험 환경에서는 띠의 왼쪽 끝이 0이다. */
const pressStripAt = async (index: number) =>
  userEvent.pointer({
    keys: "[MouseLeft]",
    target: await findStrip(),
    coords: { clientX: index * 14 + 5, clientY: 12 },
  });
const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;
const FLOOR_X = 1000;
const searchValue = (name: string) =>
  new URLSearchParams(window.location.search).get(name);

// 앱의 모듈을 처음 읽는 시간이 첫 테스트의 시간에 들지 않게 한다.
beforeAll(() => import("./app.tsx"), 60_000);

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(
        private readonly onResize: (
          entries: { target: Element; contentRect: DOMRectInit }[],
        ) => void,
      ) {}
      observe(target: Element) {
        this.onResize([
          { target, contentRect: { width: FLOOR_X, height: 600 } },
        ]);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  server.use(
    ruleHandlers.status(status),
    dayHandlers.projects({
      ...sampleProjects,
      projects: sampleProjects.projects.toReversed(),
    }),
    dayHandlers.day("sample-shop", LAST_DAY, sampleDay),
    serveEmptyDay("sample-shop", DAY_BEFORE),
    serveEmptyDay("sample-notes", "2026-11-28"),
    dayHandlers.everyActivity(),
    periodHandlers.period(samplePeriod),
    periodHandlers.period({ ...samplePeriod, days: 7 }),
    periodHandlers.everyPeriod(),
    dayHandlers.noStages(),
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

describe("앱이 여는 화면", () => {
  context("맨 처음 주소나 모르는 주소를 연 경우", () => {
    it("가장 늦게까지 일한 프로젝트의 타임라인을 연다", async () => {
      for (const path of ["/", "/nowhere"]) {
        await openAt(path);

        expect(await findScreen("sample-shop")).toBeDefined();
        expect(window.location.pathname).toBe(SHOP);
        cleanup();
      }
    });
  });

  context("개발로 켜고 부품 페이지의 주소를 연 경우", () => {
    it("부품 페이지를 보여 준다", async () => {
      await openAt("/parts");

      expect(
        await screen.findByRole(
          "heading",
          { level: 1, name: PARTS_PAGE },
          { timeout: 10_000 },
        ),
      ).toBeDefined();
      expect(window.location.pathname).toBe("/parts");
    }, 15_000);
  });

  context("빌드한 화면에서 부품 페이지의 주소를 연 경우", () => {
    it("부품 페이지 없이 첫 화면을 보여 준다", async () => {
      vi.stubEnv("DEV", false);
      await openAt("/parts");

      expect(await findScreen("sample-shop")).toBeDefined();
      expect(screen.queryByRole("heading", { name: PARTS_PAGE })).toBeNull();
    });
  });
});

describe("프로젝트가 여럿인 기록", () => {
  context("옆 메뉴에서 다른 프로젝트를 누른 경우", () => {
    it("주소와 화면 이름이 그 프로젝트로 바뀌고, 뒤로 가면 돌아온다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await findScreen("sample-shop");
      await userEvent.click(screen.getByRole("link", { name: "sample-notes" }));

      expect(await findScreen("sample-notes")).toBeDefined();
      expect(window.location.pathname).toBe(NOTES);
      expect(searchValue("day")).toBeNull();
      expect(await screen.findByText("11-28에 한 작업 없음")).toBeDefined();

      act(() => window.history.back());
      expect(await findScreen("sample-shop")).toBeDefined();
      expect(searchValue("day")).toBe(DAY_BEFORE);
    });
  });

  it("만든 화면의 탭만 있다", async () => {
    await openAt(SHOP);
    await findScreen("sample-shop");

    expect(tabs()).toEqual(["타임라인", "작업"]);
  });

  context("규칙 기록의 폴더를 정하지 않은 경우", () => {
    it("어느 화면에서나 수가 적을 수 있다는 것과 채울 설정을 보인다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          folders: [
            folder("rule-log", "unset"),
            folder("hook-log"),
            folder("session-log"),
            folder("data"),
          ],
        }),
      );

      for (const path of [SHOP, WORKS]) {
        cleanup();
        await openAt(path);

        expect(
          await screen.findByText(
            "규칙 기록을 읽지 못했다. 막음과 위반이 실제보다 적을 수 있다. SAMPLE_RULE-LOG: 값이 비어 있다",
          ),
        ).toBeDefined();
      }
    });
  });

  context("못 읽은 기록 폴더가 있는 경우", () => {
    it("읽은 폴더 단추에 그 수를 보인다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          folders: [
            folder("rule-log", "unset"),
            folder("hook-log"),
            folder("session-log"),
            folder("data"),
          ],
        }),
      );
      await openAt(SHOP);

      expect(
        await screen.findByRole("button", {
          name: "읽은 폴더 2개, 못 읽은 폴더 1개",
        }),
      ).toBeDefined();
    });
  });
});

describe("색인의 알림", () => {
  const PROBLEM = /^색인을 저장하지 못해 켤 때마다 다시 읽는다/;
  const withIndex = (over: Partial<StatusResponse["index"]>) => ({
    ...status,
    index: { ...status.index, ...over },
  });

  context("색인을 만드는 중인 경우", () => {
    it("읽은 파일 수를 다시 받아 보이고, 끝나면 지우고 더 부르지 않는다", async () => {
      const answers: Partial<StatusResponse["index"]>[] = [
        { state: "building", readFiles: 1204, totalFiles: 3310 },
        { state: "building", readFiles: 2500, totalFiles: 3310 },
        { state: "ready", readFiles: 3310, totalFiles: 3310 },
      ];
      let asked = 0;
      server.use(
        ruleHandlers.changingStatus(() => {
          const answer = answers[Math.min(asked, answers.length - 1)];
          asked += 1;

          return withIndex(answer ?? {});
        }),
      );
      await openAt(SHOP);

      expect(
        await screen.findByText("색인 중 · 1,204/3,310 파일"),
      ).toBeDefined();
      expect(
        await screen.findByText("색인 중 · 2,500/3,310 파일", undefined, {
          timeout: 4000,
        }),
      ).toBeDefined();
      await waitFor(
        () => {
          expect(screen.queryByText(/^색인 중/)).toBeNull();
        },
        { timeout: 4000 },
      );
      expect(asked).toBe(3);

      await act(() => new Promise<void>((done) => setTimeout(done, 2500)));
      expect(asked).toBe(3);
    }, 20_000);

    it("파일 수를 아직 모르면 수를 쓰지 않는다", async () => {
      server.use(ruleHandlers.status(withIndex({ state: "building" })));
      await openAt(SHOP);

      expect(await screen.findByText("색인 중")).toBeDefined();
    });
  });

  context("색인을 저장하지 못한 경우", () => {
    it.each([
      ["inside-repo", "자료 폴더가 레포 안이다"],
      ["inside-records", "자료 폴더가 기록 폴더 안이다"],
      ["denied", "자료 폴더에 쓸 권한이 없다"],
    ] as const)("까닭을 보인다: %s", async (problem, reason) => {
      server.use(ruleHandlers.status(withIndex({ problem })));
      await openAt(SHOP);

      expect((await screen.findByText(PROBLEM)).textContent).toBe(
        `색인을 저장하지 못해 켤 때마다 다시 읽는다 · ${reason}`,
      );
    });

    it("받는 동안 닫으면 받은 뒤에도, 다른 프로젝트로 옮겨도 다시 뜨지 않는다", async () => {
      let release: () => void = () => undefined;
      const held = new Promise<void>((done) => {
        release = done;
      });
      server.use(
        ruleHandlers.status(withIndex({ problem: "denied" })),
        dayHandlers.heldProjects(held, sampleProjects),
      );
      await openAt(SHOP);
      await screen.findByText(PROBLEM);
      await press("알림 닫기");
      expect(screen.queryByText(PROBLEM)).toBeNull();

      release();
      expect(await findBoard()).toBeDefined();
      expect(screen.queryByText(PROBLEM)).toBeNull();

      await userEvent.click(screen.getByRole("link", { name: "sample-notes" }));
      expect(await findScreen("sample-notes")).toBeDefined();
      expect(screen.queryByText(PROBLEM)).toBeNull();
    });
  });
});

describe("지워진 폴더에서 시작한 세션이 있는 기록", () => {
  context("읽은 폴더 창을 연 경우", () => {
    it("짐작해 합친 세션과 뺀 세션의 수를 보인다", async () => {
      const [shop, ...others] = sampleProjects.projects;
      if (!shop) throw new Error("견본에 프로젝트가 없다");
      server.use(
        dayHandlers.projects({
          ...sampleProjects,
          projects: [{ ...shop, key: "shop-key" }, ...others],
        }),
        dayHandlers.day("shop-key", LAST_DAY, sampleDay),
        dayHandlers.places({
          ...samplePlaces,
          guessed: [{ project: "shop-key", sessions: 12 }],
        }),
      );
      await openAt("/p/shop-key/timeline");
      const dialog = await openFolders();

      expect(await within(dialog).findByText(/추정/)).toBeDefined();
      const rows = within(dialog)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent);
      expect(rows).toContainEqual(
        expect.stringMatching(/^sample-shop.*세션 12/),
      );
      expect(
        within(dialog).getByText(/세션 3 · 행동 40 · 마지막 2026-11-20/),
      ).toBeDefined();
    });
  });

  context("짐작한 세션도 뺀 세션도 없는 경우", () => {
    it("폴더만 보인다", async () => {
      let answered = 0;
      server.use(
        dayHandlers.places({
          ...samplePlaces,
          guessed: [],
          unknown: { sessions: 0, actions: 0, lastDay: null },
        }),
      );
      server.events.on("response:mocked", ({ request }) => {
        if (request.url.endsWith("/api/session-places")) answered += 1;
      });
      await openAt(SHOP);
      const dialog = await openFolders();
      await waitFor(() => {
        expect(answered).toBe(1);
      });

      expect(within(dialog).getByText("/sample/session-log")).toBeDefined();
      expect(within(dialog).queryByText(/추정|세션 \d/)).toBeNull();
    });
  });

  context("그 수를 받지 못한 경우", () => {
    it("폴더는 그대로 두고 까닭을 보이고, 다시 시도하면 수가 보인다", async () => {
      server.use(dayHandlers.failedPlaces(), dayHandlers.places(samplePlaces));
      await openAt(SHOP);
      const dialog = await openFolders();
      const retry = await within(dialog).findByRole("button", {
        name: "다시 시도",
      });
      expect(within(dialog).getByText("/sample/session-log")).toBeDefined();
      await userEvent.click(retry);

      expect(await within(dialog).findByText(/세션 3 · 행동 40/)).toBeDefined();
    });
  });
});

describe("읽은 폴더의 단추", () => {
  context("읽은 폴더의 상태를 받지 못한 경우", () => {
    it("까닭을 띠에 보이고, 다시 시도하면 폴더 단추가 보인다", async () => {
      server.use(ruleHandlers.failedStatus());
      await openAt(SHOP);
      expect(
        await screen.findByText(
          "읽은 폴더를 받지 못했다. 서버가 기록을 읽지 못했다.",
        ),
      ).toBeDefined();
      server.use(ruleHandlers.status(status));
      await press("다시 시도");

      expect(
        await screen.findByRole("button", { name: "읽은 폴더 3개" }),
      ).toBeDefined();
      expect(screen.queryByText(/^읽은 폴더를 받지 못했다/)).toBeNull();
    });
  });
});

describe("프로젝트 목록", () => {
  context("창으로 돌아와 프로젝트 목록을 다시 받다 실패한 경우", () => {
    it("앞의 목록을 두고 알리고, 다시 시도하면 지운다", async () => {
      await openAt(SHOP);
      await findFloor();
      server.use(dayHandlers.failedProjects());
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      expect(
        await screen.findByText(
          "프로젝트 목록을 다시 받지 못했다. 앞의 목록이다",
        ),
      ).toBeDefined();
      server.use(dayHandlers.projects(sampleProjects));
      await press("다시 시도");

      await waitFor(() => {
        expect(screen.queryByText(/앞의 목록이다$/)).toBeNull();
      });
      expect(screen.getByRole("link", { name: "sample-notes" })).toBeDefined();
    });
  });

  context("프로젝트 목록을 못 쓰는 경우", () => {
    context("서버가 답하지 않는 경우", () => {
      it("까닭을 보이고, 다시 시도하면 화면이 열린다", async () => {
        server.use(dayHandlers.silentProjects());
        await openAt("/");
        expect(await screen.findByText("서버에 닿지 못했다")).toBeDefined();
        await press("다시 시도");

        expect(await findScreen("sample-shop")).toBeDefined();
      });
    });

    context("폴더는 읽혔고 프로젝트가 없는 경우", () => {
      it("없다고 말하고, 다시 읽으면 화면이 열린다", async () => {
        server.use(dayHandlers.noProjectsOnce());
        await openAt("/");
        expect(
          await screen.findByText("읽은 기록에 프로젝트가 없다"),
        ).toBeDefined();
        await press("다시 읽기");

        expect(await findScreen("sample-shop")).toBeDefined();
      });
    });

    context("읽은 기록 폴더가 하나도 없는 경우", () => {
      it("비어 있는 설정의 이름을 보인다", async () => {
        server.use(
          dayHandlers.projects({ ...sampleProjects, projects: [] }),
          ruleHandlers.status({
            ...status,
            folders: [
              folder("rule-log", "unset"),
              folder("hook-log", "missing"),
              folder("session-log", "missing"),
              folder("data"),
            ],
          }),
        );
        await openAt("/");

        expect(await screen.findByText("아직 읽은 폴더가 없다")).toBeDefined();
        expect(screen.getByText(/SAMPLE_RULE-LOG/)).toBeDefined();
        expect(screen.queryByText("읽은 기록에 프로젝트가 없다")).toBeNull();
      });
    });
  });
});

describe("타임라인의 날", () => {
  context("띠에 초점을 두고 왼쪽 화살표를 누른 경우", () => {
    it("앞날에 한 작업이 없다고 말하고, 마지막 날로 가거나 뒤로 갈 수 있다", async () => {
      await openAt(SHOP);
      await pressOnStrip("{ArrowLeft}");

      expect(await screen.findByText("11-30에 한 작업 없음")).toBeDefined();
      expect(searchValue("day")).toBe(DAY_BEFORE);

      act(() => window.history.back());
      await waitFor(() => {
        expect(screen.queryByText("11-30에 한 작업 없음")).toBeNull();
      });

      await pressOnStrip("{ArrowLeft}");
      await press("마지막 작업이 있는 날로");
      await waitFor(() => {
        expect(screen.queryByText("11-30에 한 작업 없음")).toBeNull();
      });
      expect(searchValue("day") ?? LAST_DAY).toBe(LAST_DAY);
    });
  });

  context("띠에 초점을 두고 오른쪽 화살표를 누른 경우", () => {
    it("뒷날이 열린다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await screen.findByText("11-30에 한 작업 없음");
      await pressOnStrip("{ArrowRight}");

      await waitFor(() => {
        expect(searchValue("day") ?? LAST_DAY).toBe(LAST_DAY);
      });
    });
  });

  context("화살표를 이어 누른 경우", () => {
    it("고른 날은 바로 옮기고 멈춘 날 하나만 연다", async () => {
      const received: string[] = [];
      server.events.on("request:start", ({ request }) => {
        const [, day] = /days\/(.+)$/.exec(request.url) ?? [];
        if (day) received.push(day);
      });
      server.use(serveEmptyDay("sample-shop", "2026-11-28"));
      await openAt(SHOP);
      await findBoard();
      await pressOnStrip("{ArrowLeft}{ArrowLeft}{ArrowLeft}");

      expect(await stripText()).toMatch(/^11-28/);
      expect(await screen.findByText("11-28에 한 작업 없음")).toBeDefined();
      expect(received).toEqual([LAST_DAY, "2026-11-28"]);
    });
  });

  context("오늘을 연 채로 오른쪽 화살표를 누른 경우", () => {
    it("오지 않은 날로 가지 않는다", async () => {
      await openAt(SHOP);
      await pressOnStrip("{ArrowRight}");

      expect(await stripText()).toMatch(/^12-01/);
    });
  });

  context("띠에서 활동이 있는 날의 자리를 누른 경우", () => {
    it("그날의 행동만 보이고 주소에 그날이 담긴다", async () => {
      const [first] = sampleDay.actions;
      const [work] = sampleDay.works;
      if (!first || !work) throw new Error("견본이 비었다");
      server.use(
        dayHandlers.day("sample-shop", "2026-11-28", {
          ...sampleDay,
          day: "2026-11-28",
          works: [work],
          actions: [first],
          instructions: [],
        }),
      );
      await openAt(SHOP);
      await pressStripAt(26);

      await waitFor(() => {
        expect(searchValue("day")).toBe("2026-11-28");
      });
      const board = await findBoard();
      await waitFor(() => {
        expect(laneTexts(board).join(" ")).toMatch(/설계행동1/);
      });
      expect(laneTexts(board).join(" ")).not.toMatch(
        /(계획|구현|리뷰|회고|마무리)행동[1-9]/,
      );
    });
  });

  context("0번인 날과 기록이 시작되기 전의 날을 연 경우", () => {
    it("띠가 0과 기록 없음을 갈라 읽는다", async () => {
      server.use(
        serveEmptyDay("sample-shop", "2026-11-14"),
        serveEmptyDay("sample-shop", "2026-11-04"),
      );
      for (const [day, text] of [
        ["2026-11-14", "11-14 · 행동 0 · 훅 막음 0"],
        ["2026-11-04", "11-04 · 기록 없음"],
      ]) {
        await openAt(`${SHOP}?day=${day}`);
        await waitFor(async () => {
          expect(await stripText()).toBe(text);
        });
        cleanup();
      }
    });
  });

  context("앞의 30일로 옮긴 경우", () => {
    const EARLIER_LAST = "2026-11-01";

    it("띠만 옮기고 고른 날은 그대로 두며, 누르면 그 자리의 날을 연다", async () => {
      server.use(
        dayHandlers.everyActivity({ firstDay: "2026-09-20" }),
        serveEmptyDay("sample-shop", "2026-10-03"),
      );
      await openAt(SHOP);
      await findStrip();
      expect(isDisabled("뒤의 30일")).toBe(true);
      await waitFor(() => {
        expect(isDisabled("앞의 30일")).toBe(false);
      });
      await press("앞의 30일");

      expect(await stripText()).toBe("12-01");
      expect(searchValue("day")).toBeNull();
      expect(isDisabled("뒤의 30일")).toBe(false);

      await pressStripAt(0);
      expect(await screen.findByText("10-03에 한 작업 없음")).toBeDefined();
      expect(searchValue("day")).toBe("2026-10-03");
    });

    it("셀 수 있는 가장 이른 날보다 앞의 30일로는 가지 않는다", async () => {
      server.use(dayHandlers.everyActivity({ firstDay: EARLIER_LAST }));
      await openAt(SHOP);
      await waitFor(() => {
        expect(isDisabled("앞의 30일")).toBe(false);
      });
      await press("앞의 30일");

      await waitFor(() => {
        expect(isDisabled("앞의 30일")).toBe(true);
      });
    });
  });

  context("날마다의 수를 받지 못한 경우", () => {
    it("띠 옆에 알리고, 하루는 그대로 보이고, 날은 옮길 수 있다", async () => {
      server.use(dayHandlers.failedActivity());
      await openAt(SHOP);

      expect(
        await screen.findByText("날마다의 수를 받지 못했다"),
      ).toBeDefined();
      expect(await findFloor()).toBeDefined();
      await pressOnStrip("{ArrowLeft}");
      expect(await screen.findByText("11-30에 한 작업 없음")).toBeDefined();

      server.use(dayHandlers.everyActivity());
      await press("다시 시도");
      await waitFor(async () => {
        expect(await stripText()).toBe("11-30 · 행동 203 · 훅 막음 3");
      });
      expect(screen.queryByText("날마다의 수를 받지 못했다")).toBeNull();
    });
  });

  context("일한 적이 없는 프로젝트를 연 경우", () => {
    it("작업이 없다고만 말하고 갈 날의 단추를 두지 않는다", async () => {
      await openAt("/p/sample-empty/timeline");

      expect(
        await screen.findByText("이 프로젝트에 한 작업 없음"),
      ).toBeDefined();
      expect(
        screen.queryByRole("button", { name: "마지막 작업이 있는 날로" }),
      ).toBeNull();
    });
  });

  context("그날의 기록을 받지 못한 경우", () => {
    it("옆 메뉴는 그대로 두고 까닭을 보이고, 다시 시도하면 열린다", async () => {
      server.use(dayHandlers.failedDay("sample-shop", DAY_BEFORE));
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      expect(
        await screen.findByText("이 날의 기록을 받지 못했다"),
      ).toBeDefined();
      expect(screen.getByRole("link", { name: "sample-notes" })).toBeDefined();

      server.use(serveEmptyDay("sample-shop", DAY_BEFORE));
      await press("다시 시도");
      expect(await screen.findByText("11-30에 한 작업 없음")).toBeDefined();
    });
  });

  context("창으로 돌아와 다시 받다 실패한 경우", () => {
    it("앞의 값을 두고 마지막으로 받은 때를 보이고, 다시 시도하면 지운다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await screen.findByText("11-30에 한 작업 없음");
      server.use(dayHandlers.failedDay("sample-shop", DAY_BEFORE));
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(
        await screen.findByText(/^마지막 \d{2}-\d{2} \d{2}:\d{2}$/),
      ).toBeDefined();
      expect(screen.getByText("11-30에 한 작업 없음")).toBeDefined();

      server.use(serveEmptyDay("sample-shop", DAY_BEFORE));
      await press("다시 시도");
      await waitFor(() => {
        expect(screen.queryByText(/^마지막 \d{2}-\d{2}/)).toBeNull();
      });
    });
  });
});

describe("「다시 시도」를 키로 누른 뒤의 초점", () => {
  const openFailedDay = async () => {
    server.use(dayHandlers.failedDay("sample-shop", DAY_BEFORE));
    await openAt(`${SHOP}?day=${DAY_BEFORE}`);
    const retry = await screen.findByRole("button", { name: "다시 시도" });
    act(() => retry.focus());

    return retry;
  };

  context("받은 경우", () => {
    it("받은 내용의 자리로 간다", async () => {
      await openFailedDay();
      server.use(serveEmptyDay("sample-shop", DAY_BEFORE));
      await userEvent.keyboard("{Enter}");
      const received = await screen.findByText("11-30에 한 작업 없음");

      await waitFor(() => {
        expect(document.activeElement).not.toBe(document.body);
      });
      expect(document.activeElement?.contains(received)).toBe(true);
    });
  });

  context("또 받지 못한 경우", () => {
    it("새로 나온 「다시 시도」로 간다", async () => {
      const pressed = await openFailedDay();
      await userEvent.keyboard("{Enter}");

      await waitFor(() => {
        const shown = screen.getByRole("button", { name: "다시 시도" });
        expect(shown).not.toBe(pressed);
        expect(document.activeElement).toBe(shown);
      });
    });
  });

  context("받는 동안 다른 곳으로 옮긴 경우", () => {
    it("옮긴 곳에 그대로 둔다", async () => {
      await openFailedDay();
      const { promise: released, resolve: release } =
        Promise.withResolvers<void>();
      server.use(
        dayHandlers.changingDay("sample-shop", DAY_BEFORE, async () => {
          await released;

          return emptyDay("sample-shop", DAY_BEFORE);
        }),
      );
      await userEvent.keyboard("{Enter}");
      const link = screen.getByRole("link", { name: "sample-notes" });
      act(() => link.focus());
      release();

      expect(await screen.findByText("11-30에 한 작업 없음")).toBeDefined();
      expect(document.activeElement).toBe(link);
    });
  });
});

describe("알림에 있는 「다시 시도」를 키로 누른 뒤의 초점", () => {
  const retryByKey = async () => {
    const retry = await screen.findByRole("button", { name: "다시 시도" });
    act(() => retry.focus());
    await userEvent.keyboard("{Enter}");
  };
  const holdFailure = (
    handlerOf: (released: Promise<void>) => Parameters<typeof server.use>[0],
  ) => {
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>();
    server.use(handlerOf(released));

    return release;
  };
  const returnToWindow = () =>
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

  context("읽은 폴더의 상태를 받은 경우", () => {
    it("본문으로 간다", async () => {
      server.use(ruleHandlers.failedStatus());
      await openAt(SHOP);
      await screen.findByText(/^읽은 폴더를 받지 못했다/);
      server.use(ruleHandlers.status(status));
      await retryByKey();
      await screen.findByRole("button", { name: "읽은 폴더 3개" });

      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });

  context("읽은 폴더의 상태를 또 받지 못한 경우", () => {
    it("「다시 시도」에 있다", async () => {
      server.use(ruleHandlers.failedStatus());
      await openAt(SHOP);
      await screen.findByText(/^읽은 폴더를 받지 못했다/);
      const release = holdFailure(ruleHandlers.heldFailedStatus);
      await retryByKey();
      await waitFor(() => {
        expect(screen.queryByText(/^읽은 폴더를 받지 못했다/)).toBeNull();
      });
      release();

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "다시 시도" }),
        );
      });
    });
  });

  context("프로젝트 목록을 다시 받은 경우", () => {
    it("본문으로 간다", async () => {
      await openAt(SHOP);
      await findFloor();
      server.use(dayHandlers.failedProjects());
      returnToWindow();
      await screen.findByText(/앞의 목록이다$/);
      server.use(dayHandlers.projects(sampleProjects));
      await retryByKey();
      await waitFor(() => {
        expect(screen.queryByText(/앞의 목록이다$/)).toBeNull();
      });

      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });

  context("하루를 다시 받다 실패한 줄인 경우", () => {
    const openStaleDay = async () => {
      await openAt(SHOP);
      await findFloor();
      server.use(dayHandlers.failedDay("sample-shop", LAST_DAY));
      returnToWindow();
      await screen.findByText(/^마지막 \d/);
    };

    it("받으면 타임라인으로 간다", async () => {
      await openStaleDay();
      server.use(dayHandlers.day("sample-shop", LAST_DAY, sampleDay));
      await retryByKey();
      await waitFor(() => {
        expect(screen.queryByText(/^마지막 \d/)).toBeNull();
      });

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("region", { name: "타임라인" }),
        );
      });
    });

    it("또 실패하면 「다시 시도」에 있다", async () => {
      await openStaleDay();
      const release = holdFailure((released) =>
        dayHandlers.changingDay("sample-shop", LAST_DAY, async () => {
          await released;

          return null;
        }),
      );
      await retryByKey();
      await screen.findByText("받는 중");
      release();

      await waitFor(() => {
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "다시 시도" }),
        );
      });
    });
  });
});

describe("작업 셋이 겹친 하루의 타임라인", () => {
  const HOURS_LATER_MS = 3 * 60 * 60_000;
  const later = (time: string) =>
    new Date(Date.parse(time) + HOURS_LATER_MS).toISOString();
  const isMorning = ({ work }: { work: string }) => work === "work-list";
  const morningMs = sampleDay.actions
    .filter(isMorning)
    .map(({ startedAt }) => Date.parse(startedAt));
  /** 어긋난 작업만 오전에 있고 나머지 작업은 세 시간 뒤에 있다. */
  const driftedMorning: DayResponse = {
    ...sampleDay,
    actions: [
      ...sampleDay.actions.filter(isMorning),
      ...sampleDay.actions
        .filter((action) => !isMorning(action))
        .map((action) => ({
          ...action,
          startedAt: later(action.startedAt),
          endedAt: action.endedAt && later(action.endedAt),
        })),
    ],
    measured: {
      ...sampleDay.measured,
      to: later(sampleDay.measured.to ?? ""),
      readAt: later(sampleDay.measured.readAt),
    },
  };
  const floorRange = async () => (await findFloor()).getAttribute("aria-label");

  context("고른 것 없이 연 경우", () => {
    it("마지막으로 어긋난 작업의 그날 처음부터 끝까지를 담고 막힘과 수를 보인다", async () => {
      server.use(dayHandlers.day("sample-shop", LAST_DAY, driftedMorning));
      await openAt(SHOP);
      const board = await findBoard();

      expect(
        await within(board).findByRole("button", {
          name: "sample-commit-guard 또 막힘",
        }),
      ).toBeDefined();
      expect(
        within(board).getByRole("button", { name: "sample-commit-guard 막힘" }),
      ).toBeDefined();
      const range = await floorRange();
      expect(range).toContain(`${formatClock(morningMs[0] ?? 0)}부터`);
      expect(
        within(board).getByRole("button", { name: /retro\.md/ }),
      ).toBeDefined();
      expect(laneTexts(board)).toEqual([
        "지시2번",
        "설계행동3",
        "계획행동2",
        "구현행동6막힘2",
        "리뷰행동6",
        "회고행동1",
        "마무리행동2",
        "단계모름행동0",
      ]);
      expect(window.location.search).toBe("");

      await press("이 작업의 때에 맞춤");
      await waitFor(() => {
        expect(searchValue("span")).not.toBeNull();
      });
      expect(await floorRange()).toBe(range);
    });
  });

  context("고른 작업의 행동이 짧은 것 하나뿐인 경우", () => {
    it("가장 좁은 확대에서 멈춘다", async () => {
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          actions: sampleDay.actions.filter(
            ({ call, work }) => work !== "work-session" || call === "note-01",
          ),
        }),
      );
      await openAt(`${SHOP}?work=work-session`);
      await findFloor();

      expect(groupText("확대")).toMatch(/(^|\D)1분/);
    });
  });

  context("작업 하나를 골랐다가 모든 작업을 고른 경우", () => {
    it("고르지 않은 작업의 네모에만 작업의 이름이 붙고, 모든 작업이면 붙지 않는다", async () => {
      await openAt(`${SHOP}?work=work-cart&${centeredAt("list-09")}`);
      const cartBoard = await findBoard();

      expect(
        await within(cartBoard).findByRole("button", {
          name: /^목록에 거르기 더하기.*고치기 filter\.ts/,
        }),
      ).toBeDefined();
      expect(
        within(cartBoard).getByRole("button", {
          name: /^고치기 cart\.test\.ts/,
        }),
      ).toBeDefined();
      expect(laneTexts(cartBoard)).toEqual([
        "지시1번",
        "설계행동0",
        "계획행동0",
        "구현행동6",
        "리뷰행동3",
        "회고행동0",
        "마무리행동0",
        "단계모름행동1",
      ]);
      cleanup();

      await openAt(`${SHOP}?work=all&${centeredAt("list-09")}`);
      const board = await findBoard();

      expect(
        await within(board).findByRole("button", {
          name: /^고치기 filter\.ts/,
        }),
      ).toBeDefined();
      expect(
        within(board).getByRole("button", { name: /^고치기 cart\.test\.ts/ }),
      ).toBeDefined();
      expect(laneTexts(board)).toContain("단계모름행동4");
    });
  });

  context("네모에 올린 경우", () => {
    it("돈 시간을 보이고, 사용자를 기다린 행동이면 기다렸다고 보인다", async () => {
      await openAt(SHOP);
      const board = await findBoard();
      await userEvent.hover(
        await within(board).findByRole("button", {
          name: /^고치기 filter\.ts/,
        }),
      );
      const ran = await screen.findByRole("tooltip");
      expect(ran.textContent).toContain("돈 시간 9초");

      await userEvent.hover(
        within(board).getByRole("button", { name: /^AskUserQuestion/ }),
      );
      await waitFor(() => {
        const { textContent } = screen.getByRole("tooltip");
        expect(textContent).toContain("사용자를 기다림");
        expect(textContent).not.toContain("돈 시간");
      });
    });
  });

  context("네모의 풍선이 뜬 경우", () => {
    const openOn = async (show: (block: HTMLElement) => unknown) => {
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}&span=60000`);
      const block = await within(await findFloor()).findByRole("button", {
        name: /^고치기 filter\.ts/,
      });
      await show(block);
      await screen.findByRole("tooltip");

      return block;
    };

    it("초점을 둬도 뜨고, 네모의 이름은 남고 풍선의 글이 설명으로 붙는다", async () => {
      const block = await openOn((own) => act(() => own.focus()));

      expect(block.getAttribute("aria-label")).toMatch(/^고치기 filter\.ts, /);
      const described = block.getAttribute("aria-describedby");
      expect(
        described && document.getElementById(described)?.textContent,
      ).toContain("돈 시간 9초");
    });

    it("구르거나 확대해 그 네모가 사라지면 풍선도 닫힌다", async () => {
      const rolled = await openOn((own) => userEvent.hover(own));
      fireEvent.wheel(await findFloor(), { deltaX: 5000 });
      await waitFor(() => {
        expect(rolled.isConnected).toBe(false);
      });
      await waitFor(() => {
        expect(screen.queryByRole("tooltip")).toBeNull();
      });

      cleanup();
      const zoomed = await openOn((own) => userEvent.hover(own));
      act(() => {
        window.history.pushState(
          null,
          "",
          `${SHOP}?work=all&${centeredAt("note-01")}&span=60000`,
        );
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
      await waitFor(() => {
        expect(zoomed.isConnected).toBe(false);
      });
      await waitFor(() => {
        expect(screen.queryByRole("tooltip")).toBeNull();
      });
    });

    it("Esc나 누르기로 닫힌다", async () => {
      await openOn((own) => userEvent.hover(own));
      await userEvent.keyboard("{Escape}");
      await waitFor(() => {
        expect(screen.queryByRole("tooltip")).toBeNull();
      });

      cleanup();
      const block = await openOn((own) => userEvent.hover(own));
      await userEvent.click(block);
      await waitFor(() => {
        expect(screen.queryByRole("tooltip")).toBeNull();
      });
    });
  });

  context("네모와 막힘 표시를 누른 경우", () => {
    it("그 행동을 보던 때와 함께 주소에 담는다", async () => {
      await openAt(`${SHOP}?work=work-list&${centeredAt("list-09")}`);
      const board = await findBoard();
      await userEvent.click(
        await within(board).findByRole("button", {
          name: /^고치기 filter\.ts/,
        }),
      );
      await waitFor(() => {
        expect(searchValue("action")).toBe("list-07");
      });

      await userEvent.click(
        within(board).getByRole("button", {
          name: "sample-commit-guard 또 막힘",
        }),
      );
      await waitFor(() => {
        expect(searchValue("action")).toBe("list-09");
      });
      expect(searchValue("work")).toBe("work-list");
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-09"));
    });
  });

  context("아무 작업도 하지 않은 5분 넘는 틈이 보이는 경우", () => {
    it("틈을 접고 그 길이를 알린다", async () => {
      await openAt(`${SHOP}?${centeredAt("note-01")}`);
      const board = await findBoard();

      expect(
        await within(board).findByRole("img", { name: "접은 틈 6분" }),
      ).toBeDefined();
    });
  });

  context("접은 틈 셋 가운데 뒤의 둘이 붙어 있는 경우", () => {
    it("겹칠 길이는 빼고, 그 틈에 올리면 보인다", async () => {
      const [first] = sampleDay.actions;
      if (!first) throw new Error("견본에 행동이 없다");
      const startMs = Date.parse(first.startedAt);
      const actionAt = (minute: number) => ({
        ...first,
        call: `spread-${minute}`,
        message: `msg-spread-${minute}`,
        startedAt: new Date(startMs + minute * 60_000).toISOString(),
        endedAt: new Date(startMs + (minute + 1) * 60_000).toISOString(),
      });
      const steady = Array.from({ length: 40 }, (_, index) => 13 + index * 4);
      const lastMinute = 13 + 39 * 4;
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          instructions: [],
          actions: [0, ...steady, lastMinute + 12, lastMinute + 26].map(
            actionAt,
          ),
        }),
      );
      await openAt(`${SHOP}?work=all`);
      const floor = await findFloor();
      await press("한 화면에 맞춤");
      const hidden = await within(floor).findByRole("img", {
        name: "접은 틈 9분",
      });

      expect(screen.getByText("8분")).toBeDefined();
      expect(screen.getByText("7분")).toBeDefined();
      expect(screen.queryByText("9분")).toBeNull();

      await userEvent.hover(hidden);
      expect((await screen.findByRole("tooltip")).textContent).toContain("9분");
    });
  });

  context("단계 기록이 없는 날인 경우", () => {
    it("행동을 단계 모름에 다 보이고 여섯 단계에는 기록이 없다고 쓴다", async () => {
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          hasStageRecord: false,
          actions: sampleDay.actions.map((action) => ({
            ...action,
            stage: "unknown",
            stageSource: "none",
          })),
        }),
      );
      await openAt(SHOP);
      const board = await findBoard();

      expect(
        await within(board).findByRole("button", {
          name: /^고치기 filter\.ts/,
        }),
      ).toBeDefined();
      expect(within(board).getAllByText("단계 기록 없음")).toHaveLength(6);
      expect(laneTexts(board)).toContain("단계모름행동20막힘2");
    });
  });
});

describe("타임라인의 머리", () => {
  context("작업을 고른 경우", () => {
    it("보던 때를 두고 그 작업의 막힘 수를 그날의 수와 함께 보인다", async () => {
      await openAt(`${SHOP}?work=work-list&${centeredAt("list-09")}`);
      await findFloor();
      expect(groupText("훅 막음")).toContain("2/2");
      await userEvent.click(
        screen.getByRole("button", {
          name: /^작업 고르기.*목록에 거르기 더하기/,
        }),
      );
      const names = (await screen.findAllByRole("menuitemradio")).map(
        ({ textContent }) => textContent,
      );
      expect(names).toEqual([
        expect.stringContaining("모든 작업"),
        expect.stringMatching(/목록에 거르기 더하기.*어긋남/),
        expect.stringMatching(/shop-cart-total(?!.*어긋남)/),
        expect.stringMatching(/sess-notes.*세션/),
      ]);
      await userEvent.keyboard("{Escape}");

      await pickWork(/shop-cart-total/);
      await waitFor(() => {
        expect(searchValue("work")).toBe("work-cart");
      });
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-09"));
      expect(groupText("훅 막음")).toContain("0/2");

      await pickWork(/모든 작업/);
      await waitFor(() => {
        expect(searchValue("work")).toBe("all");
      });
      expect(groupText("훅 막음")).toMatch(/(?<!\/)2$/);
    });
  });

  context("고른 작업의 때를 누른 경우", () => {
    it("그 작업의 처음과 끝이 다 보인다", async () => {
      await openAt(`${SHOP}?work=work-list&${centeredAt("list-09")}`);
      const board = await findBoard();
      await findFloor();
      expect(
        within(board).queryByRole("button", { name: /retro\.md/ }),
      ).toBeNull();
      await press("이 작업의 때에 맞춤");

      expect(
        await within(board).findByRole("button", { name: /retro\.md/ }),
      ).toBeDefined();
      expect(
        within(board).getByRole("button", { name: /PRD\.md/ }),
      ).toBeDefined();
    });
  });

  context("5분을 보다가 넓히고 좁히고 하루에 맞춘 경우", () => {
    it("가운데의 때를 두고 보이는 길이를 바꾸고, 맞추면 하루가 다 보인다", async () => {
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}&span=300000`);
      const floor = await findFloor();
      expect(groupText("확대")).toContain("5분");

      await press("넓게 보기");
      await waitFor(() => {
        expect(searchValue("span")).toBe("600000");
      });
      expect(groupText("확대")).toContain("10분");
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-07"));

      await press("좁게 보기");
      await waitFor(() => {
        expect(searchValue("span")).toBe("300000");
      });
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-07"));

      await press("한 화면에 맞춤");
      const firstMs = Date.parse(sampleDay.actions[0]?.startedAt ?? "");
      await waitFor(() => {
        expect(floor.getAttribute("aria-label")).toContain(
          `${formatClock(firstMs)}부터`,
        );
      });
      expect(
        within(floor).getByRole("button", { name: /notes\.md/ }),
      ).toBeDefined();
    });
  });

  context("바닥이 1440 창의 1230px보다 좁은 경우", () => {
    it("때만 담긴 주소면 1분의 폭을 지키고 보이는 길이를 줄인다", async () => {
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}`);
      await findFloor();

      expect(groupText("확대")).toContain("4분");
    });
  });

  context("빈 바닥을 끈 경우", () => {
    it("손을 떼면 옮긴 때를 주소에 담는다", async () => {
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}&span=300000`);
      const floor = await findFloor();
      const search = window.location.search;
      const beforeMs = Number(searchValue("at"));
      Object.assign(floor, {
        setPointerCapture: () => {},
        hasPointerCapture: () => true,
        releasePointerCapture: () => {},
      });
      const user = userEvent.setup();
      await user.pointer([
        {
          keys: "[MouseLeft>]",
          target: floor,
          coords: { clientX: 500, clientY: 300 },
        },
        { coords: { clientX: 550, clientY: 300 } },
        { coords: { clientX: 600, clientY: 300 } },
      ]);
      expect(window.location.search).toBe(search);
      await user.pointer({ keys: "[/MouseLeft]" });

      await waitFor(() => {
        expect(Number(searchValue("at"))).toBe(beforeMs - 30_000);
      });
      expect(searchValue("span")).toBe("300000");
    });
  });
});

describe("고른 행동의 상세", () => {
  context("네모를 누른 경우", () => {
    it("행동의 값을 보이고, 닫으면 보던 때를 두고 초점이 타임라인의 그 행동으로 돌아간다", async () => {
      await openAt(SHOP);
      const board = await findBoard();
      const block = await within(board).findByRole("button", {
        name: /^고치기 filter\.ts/,
      });
      await userEvent.click(block);

      const text = plainText(await findDetail());
      expect(text).toContain("고치기filter.ts");
      expect(text).toContain(`시각${secondsOf("list-07")}`);
      expect(text).toContain("돈시간9초");
      expect(text).toContain("다음행동까지11초");
      expect(text).toContain("작업목록에거르기더하기");
      expect(text).toContain("단계구현추정");
      expect(text).not.toContain("막힘의이어짐");

      const at = searchValue("at");
      await press("닫기");
      await waitFor(() => {
        expect(
          screen.queryByRole("complementary", { name: "상세" }),
        ).toBeNull();
      });
      expect(searchValue("action")).toBeNull();
      expect(searchValue("at")).toBe(at);
      expect(document.activeElement).toBe(await findFloor());
      expect(await currentName()).toMatch(/^고치기 filter\.ts/);
    });
  });

  context("상세가 열려 바닥이 좁아진 경우", () => {
    const WIDE_X = 1000;
    const NARROW_X = 600;
    const WIDE_MS = 300_000;
    const NARROW_HALF_MS = (WIDE_MS * NARROW_X) / WIDE_X / 2;
    const pickedMs = Number(centeredAt("list-07").slice(3));
    /** 부르면 바닥의 폭이 바뀐다. */
    const stubWidths = () => {
      const resizes = new Set<(width: number) => void>();
      vi.stubGlobal(
        "ResizeObserver",
        class {
          private resize: ((width: number) => void) | undefined;
          constructor(
            private readonly onResize: (
              entries: { target: Element; contentRect: DOMRectInit }[],
            ) => void,
          ) {}
          observe(target: Element) {
            this.resize = (width) =>
              this.onResize([{ target, contentRect: { width, height: 600 } }]);
            resizes.add(this.resize);
            this.resize(WIDE_X);
          }
          unobserve() {}
          disconnect() {
            if (this.resize) resizes.delete(this.resize);
          }
        },
      );

      return (width: number) =>
        act(() => {
          for (const resize of resizes) resize(width);
        });
    };
    const selectAwayFrom = async (awayMs: number) => {
      const resizeTo = stubWidths();
      await openAt(`${SHOP}?work=all&at=${pickedMs + awayMs}&span=${WIDE_MS}`);
      await userEvent.click(
        await within(await findFloor()).findByRole("button", {
          name: /^고치기 filter\.ts/,
        }),
      );
      await findDetail();
      expect(searchValue("at")).toBe(String(pickedMs + awayMs));
      resizeTo(NARROW_X);
      await waitFor(() => {
        expect(searchValue("span")).toBe(String(NARROW_HALF_MS * 2));
      });
    };

    it.each([
      ["왼쪽", 130_000],
      ["오른쪽", -130_000],
    ])(
      "고른 행동이 %s 끝에 있었으면 보이는 만큼만 옮긴다",
      async (_, awayMs) => {
        await selectAwayFrom(awayMs);

        const movedMs = Number(searchValue("at")) - pickedMs;
        expect(Math.abs(movedMs)).toBeLessThan(NARROW_HALF_MS);
        expect(Math.sign(movedMs)).toBe(Math.sign(awayMs));
        expect(searchValue("action")).toBe("list-07");
      },
    );

    it("고른 행동이 그대로 보이면 보던 때를 둔다", async () => {
      await selectAwayFrom(30_000);

      expect(searchValue("at")).toBe(String(pickedMs + 30_000));
    });
  });

  context("기록에 그대로 있지 않은 값인 경우", () => {
    it("단계를 어디서 알았는지와 모르는 것을 말로 보인다", async () => {
      expect(plainText(await openDetail("list-05"))).toContain(
        "앞행동에서이은단계",
      );
      expect(plainText(await openDetail("cart-07"))).toContain("단계밖");

      const waited = plainText(await openDetail("list-ask"));
      expect(waited).toContain("돈시간사용자를기다림");

      const running = plainText(await openDetail("cart-08"));
      expect(running).toContain("끝을모름");
      expect(running).toContain("50초추정");
    });

    it("맡긴 에이전트의 행동이면 맡긴 행동이나 찾지 못한 까닭을 보인다", async () => {
      expect(plainText(await openDetail("help-03"))).toContain(
        `맡긴행동에이전트${secondsOf("list-11")}`,
      );
      expect(plainText(await openDetail("cart-help-02"))).toContain(
        "부른곳모름",
      );
      expect(plainText(await openDetail("cart-help-01"))).toContain(
        "맡긴행동이이날에없음",
      );
    });
  });

  context("같은 훅에 또 막힌 네모를 누른 경우", () => {
    it("막힘부터 통과까지를 때와 막힌 명령과 보인 글로 차례로 보인다", async () => {
      const detail = await openDetail("list-09");
      const chain = within(detail).getByRole("list", {
        name: "막힘의 이어짐",
      });
      await within(chain).findByText("모두 고르는 말은 쓸 수 없다");
      const instructedMs = Date.parse(sampleDay.instructions[2]?.at ?? "");

      expect(
        within(chain)
          .getAllByRole("listitem")
          .map((item) => plainText(item)),
      ).toEqual([
        expect.stringMatching(
          new RegExp(
            `^${secondsOf("list-08")}막힘.*samplesave--all.*바꾼파일을하나씩고른다`,
          ),
        ),
        expect.stringMatching(
          new RegExp(
            `^${secondsOf("list-09")}또막힘.*samplesave--every.*모두고르는말은쓸수없다`,
          ),
        ),
        expect.stringMatching(
          new RegExp(`^${formatClockSeconds(instructedMs)}지시`),
        ),
        expect.stringMatching(
          new RegExp(`^${secondsOf("list-10")}통과.*samplesavefilter\\.ts`),
        ),
      ]);
      expect(plainText(detail)).toMatch(
        /그뒤로이작업에서sample-commit-guard가막은것은0번이다/,
      );
    });

    it("이 작업의 몇째 막힘인지 보이고, 앞 막힘으로 가면 그 때를 보인다", async () => {
      const detail = await openDetail("list-09");
      expect(plainText(detail)).toContain("이작업의막힘2/2");
      expect(
        within(detail)
          .getByRole("button", { name: "뒤 막힘" })
          .hasAttribute("disabled"),
      ).toBe(true);
      await userEvent.click(
        within(detail).getByRole("button", { name: "앞 막힘" }),
      );

      await waitFor(() => {
        expect(searchValue("action")).toBe("list-08");
      });
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-08"));
      expect(plainText(await findDetail())).toContain("이작업의막힘1/2");
    });
  });

  context("막힌 명령이 길고 보인 글에 도구의 머리말이 붙은 경우", () => {
    it("명령을 접어 두고 머리말을 뺀 글을 보이고, 누르면 명령을 펼친다", async () => {
      server.use(
        ruleHandlers.source("list-09", {
          ...againSource,
          blocked: command("sample save --every ".repeat(40)),
          said: piece(
            "PreToolUse:Bash hook error: [sample hook 10]: 모두 고르는 말은 쓸 수 없다",
          ),
        }),
      );
      const detail = await openDetail("list-09");

      expect(
        await within(detail).findByText("모두 고르는 말은 쓸 수 없다"),
      ).toBeDefined();
      const toggle = within(detail).getByRole("button", {
        name: "명령 펼치기",
      });
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      await userEvent.click(toggle);
      expect(
        within(detail)
          .getByRole("button", { name: "명령 접기" })
          .getAttribute("aria-expanded"),
      ).toBe("true");
    });
  });

  context("장치가 보인 글이 긴 경우", () => {
    it("글을 접어 두고, 누르면 펼치고 다시 누르면 접는다", async () => {
      server.use(
        ruleHandlers.source("list-09", {
          ...againSource,
          said: piece("모두 고르는 말은 쓸 수 없다\n".repeat(12)),
        }),
      );
      const detail = await openDetail("list-09");
      const toggle = await within(detail).findByRole("button", {
        name: "글 펼치기",
      });
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      await userEvent.click(toggle);

      const close = within(detail).getByRole("button", { name: "글 접기" });
      expect(close.getAttribute("aria-expanded")).toBe("true");
      await userEvent.click(close);
      expect(
        within(detail).getByRole("button", { name: "글 펼치기" }),
      ).toBeDefined();
    });
  });

  context("장치가 보인 글이 짧은 경우", () => {
    it("단추를 두지 않는다", async () => {
      const detail = await openDetail("list-09");
      await within(detail).findByText("모두 고르는 말은 쓸 수 없다");

      expect(within(detail).queryByRole("button", { name: /^글 / })).toBeNull();
    });
  });

  context("막히지 않은 행동인 경우", () => {
    it("상세를 열면 원문을 받아 한 일로 보이고, 올린 때에는 받지 않는다", async () => {
      const asked: string[] = [];
      server.use(
        dayHandlers.everyActionSource(command("sample test --watch"), (call) =>
          asked.push(call),
        ),
      );
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}`);
      const block = await within(await findFloor()).findByRole("button", {
        name: /^고치기 filter\.ts/,
      });
      await userEvent.hover(block);
      await screen.findByRole("tooltip");
      expect(asked).toEqual([]);
      expect(document.body.textContent).not.toContain("sample test --watch");

      await userEvent.click(block);
      const detail = await findDetail();
      expect(
        within(detail).getByRole("heading", { name: "한 일" }),
      ).toBeDefined();
      expect(
        await within(detail).findByText("sample test --watch"),
      ).toBeDefined();
      expect(asked).toEqual(["list-07"]);
    });

    it("원문을 받지 못하면 까닭을 보이고, 다시 시도하면 보인다", async () => {
      server.use(dayHandlers.failedActionSource("list-07"));
      const detail = await openDetail("list-07");
      expect(
        await within(detail).findByText("원문을 받지 못했다"),
      ).toBeDefined();
      expect(plainText(detail)).toContain("서버가기록을읽지못했다");
      expect(plainText(detail)).toContain("돈시간9초");
      await userEvent.click(
        within(detail).getByRole("button", { name: "다시 시도" }),
      );

      expect(await within(detail).findByText("sample run")).toBeDefined();
      expect(within(detail).queryByText("원문을 받지 못했다")).toBeNull();
    });
  });

  context("막힌 행동인 경우", () => {
    it("한 일을 두지 않는다", async () => {
      const detail = await openDetail("list-08");
      await within(detail).findByText("바꾼 파일을 하나씩 고른다");

      expect(
        within(detail).queryByRole("heading", { name: "한 일" }),
      ).toBeNull();
    });
  });

  context("단계를 적은 줄이 있는 작업인 경우", () => {
    const NO_OTHER = "이행동까지다른단계를적은기록이없다.";
    const startOf = (
      stage: WorkStagesResponse["starts"][number]["stage"],
      startMs: number,
    ) => ({
      stage,
      at: new Date(startMs).toISOString(),
      todo: "할 일 없음",
      why: "이유 없음",
    });
    const listMs = (call: string) => Number(centeredAt(call).slice(3));
    const serveStarts = (starts: WorkStagesResponse["starts"]) =>
      server.use(
        dayHandlers.workStages("sample-shop", "work-list", {
          ...sampleStages,
          work: "work-list",
          starts,
        }),
      );

    it("그 단계를 시작했다고 적은 때를 보이고, 사이에 다른 단계가 없으면 그렇다고 쓴다", async () => {
      serveStarts([
        startOf("implement", listMs("list-06") - 60_000),
        startOf("implement", listMs("list-06")),
        startOf("review", listMs("list-11")),
      ]);
      const detail = await openDetail("list-07");

      await waitFor(() => {
        expect(plainText(detail)).toContain(
          `${formatClock(listMs("list-06"))}에구현을시작했다고적었다.${NO_OTHER}`,
        );
      });
    });

    it("사이에 다른 단계를 적었으면 시작한 때만 쓴다", async () => {
      serveStarts([
        startOf("implement", listMs("list-06")),
        startOf("design", listMs("list-06") + 1000),
      ]);
      const detail = await openDetail("list-07");

      await waitFor(() => {
        expect(plainText(detail)).toContain("에구현을시작했다고적었다.");
      });
      expect(plainText(detail)).not.toContain(NO_OTHER);
    });

    it("앞날에 적은 줄이면 날짜도 쓴다", async () => {
      const yesterday = listMs("list-06") - 24 * 60 * 60_000;
      serveStarts([startOf("review", yesterday)]);
      const detail = await openDetail("list-11");

      await waitFor(() => {
        expect(plainText(detail)).toContain(
          `${formatMoment(yesterday).replaceAll(" ", "")}에리뷰를시작했다고적었다.`,
        );
      });
    });

    it("그 단계의 줄이 행동 뒤에만 있으면 근거를 짓지 않는다", async () => {
      serveStarts([
        startOf("design", listMs("list-01")),
        startOf("implement", listMs("list-07") + 1000),
      ]);
      const detail = await openDetail("list-07");
      await within(detail).findByText("sample run");
      await act(() => new Promise<void>((done) => setTimeout(done, 100)));

      expect(plainText(detail)).not.toContain("시작했다고적었다");
      expect(plainText(detail)).not.toContain(NO_OTHER);
    });

    it("줄을 받지 못하면 알리고, 다시 시도하면 근거가 보인다", async () => {
      serveStarts([startOf("implement", listMs("list-06"))]);
      server.use(dayHandlers.failedStages("sample-shop", "work-list"));
      const detail = await openDetail("list-07");
      expect(
        await within(detail).findByText("단계를 적은 기록을 받지 못했다"),
      ).toBeDefined();
      await userEvent.click(
        within(detail).getByRole("button", { name: "다시 시도" }),
      );

      await waitFor(() => {
        expect(plainText(detail)).toContain("에구현을시작했다고적었다.");
      });
    });
  });

  context.each([
    ["막히지 않은 행동", "list-07", "sample run"],
    ["막힌 행동", "list-08", "바꾼 파일을 하나씩 고른다"],
  ])("%s의 원문을 받은 경우", (_, call, text) => {
    it("상세를 닫았다 다시 열면 앞에 받은 글이 기다림 없이 보인다", async () => {
      await within(await openDetail(call)).findByText(text);
      server.use(
        dayHandlers.silentActionSource(call),
        ruleHandlers.silentSource(call),
      );
      await press("닫기");
      await waitFor(() => {
        expect(screen.queryByText(text)).toBeNull();
      });
      const block = await findBlock(call);
      if (!block) throw new Error(`${call}의 네모가 없다`);
      await userEvent.click(block);

      expect(within(await findDetail()).getByText(text)).toBeDefined();
    });

    it("창으로 돌아오면 하루만 다시 받고 원문은 다시 받지 않는다", async () => {
      let days = 0;
      const asked: string[] = [];
      server.use(
        dayHandlers.changingDay("sample-shop", LAST_DAY, () => {
          days += 1;

          return sampleDay;
        }),
        dayHandlers.everyActionSource(command("sample run"), (own) =>
          asked.push(own),
        ),
        ruleHandlers.source("list-08", firstSource, (own) => asked.push(own)),
      );
      const detail = await openDetail(call);
      await within(detail).findByText(text);
      expect(days).toBe(1);
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await waitFor(() => {
        expect(days).toBe(2);
      });
      await act(() => new Promise<void>((done) => setTimeout(done, 50)));

      expect(asked).toEqual([call]);
      expect(within(detail).getByText(text)).toBeDefined();
    });
  });

  context("막힌 행동의 원문을 받지 못한 경우", () => {
    it("그 막힘의 자리에만 까닭을 보이고, 다시 시도하면 새 까닭이나 글로 바뀐다", async () => {
      server.use(
        ruleHandlers.unreachableSource("list-08"),
        ruleHandlers.oddSource("list-08"),
      );
      const detail = await openDetail("list-09");
      const chain = within(detail).getByRole("list", { name: "막힘의 이어짐" });
      const [first, ...others] = within(chain).getAllByRole("listitem");
      if (!first) throw new Error("이어짐의 첫 막힘이 없다");
      const retry = () =>
        userEvent.click(
          within(first).getByRole("button", { name: "다시 시도" }),
        );
      const expectOthers = async () => {
        await within(chain).findByText("모두 고르는 말은 쓸 수 없다");
        expect(others.map(plainText).join("")).toContain("samplesavefilter.ts");
        expect(plainText(detail)).toContain("이작업의막힘2/2");
      };
      await within(first).findByText("원문을 받지 못했다");
      const unreachable = plainText(first);
      await expectOthers();

      await retry();
      await waitFor(() => {
        expect(plainText(first)).toContain("원문을받지못했다");
        expect(plainText(first)).not.toBe(unreachable);
      });
      await expectOthers();

      await retry();
      expect(
        await within(first).findByText("바꾼 파일을 하나씩 고른다"),
      ).toBeDefined();
      await expectOthers();
    });

    it("다시 시도하면 그 답으로 그리는 끝 행동도 명령으로 바뀐다", async () => {
      server.use(ruleHandlers.failedSource("list-09"));
      const detail = await openDetail("list-09");
      const chain = within(detail).getByRole("list", { name: "막힘의 이어짐" });
      await within(chain).findByText("원문을 받지 못했다");
      const [end] = within(chain).getAllByRole("listitem").slice(-1);
      if (!end) throw new Error("이어짐의 끝 행동이 없다");
      expect(plainText(end)).toMatch(/통과명령$/);
      expect(within(chain).getAllByRole("button")).toHaveLength(1);
      await userEvent.click(
        within(chain).getByRole("button", { name: "다시 시도" }),
      );

      expect(
        await within(end).findByText("sample save filter.ts"),
      ).toBeDefined();
    });

    context("다시 시도한 답이 늦는 경우", () => {
      it("까닭과 초점을 그대로 두고 단추로 받는 중임을 알리며, 또 눌러도 다시 묻지 않는다", async () => {
        const answer = Promise.withResolvers<void>();
        const onAsk = vi.fn();
        server.use(
          ruleHandlers.failedSource("list-09"),
          ruleHandlers.heldSource(answer.promise, againSource, onAsk),
        );
        const detail = await openDetail("list-09");
        const chain = within(detail).getByRole("list", {
          name: "막힘의 이어짐",
        });
        await userEvent.click(
          await within(chain).findByRole("button", { name: "다시 시도" }),
        );

        const receiving = await within(chain).findByRole("button", {
          name: "받는 중",
        });
        expect(receiving.getAttribute("aria-disabled")).toBe("true");
        expect(document.activeElement).toBe(receiving);
        expect(plainText(chain)).toContain("서버가기록을읽지못했다");

        await userEvent.click(receiving);
        answer.resolve();

        expect(
          await within(chain).findByText("sample save filter.ts"),
        ).toBeDefined();
        expect(onAsk).toHaveBeenCalledTimes(1);
      });
    });

    context("막힘 둘을 다시 시도했고 한쪽 답이 늦는 경우", () => {
      it.each([
        ["앞 막힘", firstSource, againSource, "sample save filter.ts"],
        ["뒤 막힘", againSource, firstSource, "sample save --all"],
      ])(
        "%s의 답이 늦어도 먼저 온 다른 막힘의 원문을 보인다",
        async (_, lateSource, soonSource, soonText) => {
          const answer = Promise.withResolvers<void>();
          server.use(
            ruleHandlers.failedSource(lateSource.call),
            ruleHandlers.failedSource(soonSource.call),
            ruleHandlers.silentSource(lateSource.call),
            ruleHandlers.heldSource(answer.promise, soonSource),
          );
          const detail = await openDetail("list-09");
          const chain = within(detail).getByRole("list", {
            name: "막힘의 이어짐",
          });
          await waitFor(() => {
            expect(
              within(chain).getAllByRole("button", { name: "다시 시도" }),
            ).toHaveLength(2);
          });
          for (const retry of within(chain).getAllByRole("button", {
            name: "다시 시도",
          })) {
            await userEvent.click(retry);
          }
          answer.resolve();

          expect(await within(chain).findByText(soonText)).toBeDefined();
          expect(
            within(chain).getAllByRole("button", { name: "받는 중" }),
          ).toHaveLength(1);
        },
      );
    });

    // React는 기다리는 경계 둘의 차례가 겹치면 서로를 끝없이 깨운다. 앞 답이 막 온 때 늘 겹친다.
    context("앞 막힘의 답이 막 온 때 다시 시도한 경우", () => {
      it("그리기를 되풀이하지 않고 원문을 보인다", async () => {
        const commits = countCommits();
        const mount = vi.spyOn(QueryClient.prototype, "mount");
        const answer = Promise.withResolvers<void>();
        server.use(
          ruleHandlers.heldSource(answer.promise, firstSource),
          ruleHandlers.failedSource("list-09"),
        );
        await openAt(`${SHOP}?work=all&action=list-09`, commits.onRender);
        const retry = await within(
          await screen.findByRole("list", { name: "막힘의 이어짐" }),
        ).findByRole("button", { name: "다시 시도" });

        const [client] = mount.mock.contexts.slice(-1);
        if (!(client instanceof QueryClient))
          throw new Error("앱의 쿼리가 없다");
        await act(() => delay(50));

        const answered = new Promise<void>((resolve) => {
          const stop = client.getQueryCache().subscribe(({ type, query }) => {
            if (type !== "updated" || query.state.status !== "success") return;
            if (!query.queryHash.includes("list-08")) return;

            stop();
            resolve();
          });
        });
        answer.resolve();
        await answered;
        // 답이 화면에 알려진 뒤, React가 그것을 그리기 전이다.
        await afterMicrotasks(50);
        commits.start();
        await userEvent.click(retry, { delay: null });
        await act(() => delay(50));

        expect(await screen.findByText("sample save filter.ts")).toBeDefined();
      });
    });

    it("행동의 값은 그대로 두고 까닭을 보이고, 다시 시도하면 원문이 보인다", async () => {
      server.use(ruleHandlers.failedSource("list-08"));
      const detail = await openDetail("list-08");
      expect(
        await within(detail).findByText(/원문을 받지 못했다/),
      ).toBeDefined();
      expect(plainText(detail)).toContain("서버가기록을읽지못했다");
      expect(plainText(detail)).toContain("돈시간1초");
      await userEvent.click(
        within(detail).getByRole("button", { name: "다시 시도" }),
      );

      expect(
        await within(detail).findByText("바꾼 파일을 하나씩 고른다"),
      ).toBeDefined();
      expect(within(detail).queryByText(/원문을 받지 못했다/)).toBeNull();
    });
  });
});

describe("타임라인의 키", () => {
  const blockId = (call: string) => `action-${call}`;
  const focusFloor = async () => {
    const floor = await findFloor();
    act(() => floor.focus());

    return floor;
  };
  const expectCurrent = async (call: string) => {
    await waitFor(async () => {
      expect((await findFloor()).getAttribute("aria-activedescendant")).toBe(
        blockId(call),
      );
    });
    expect(await findBlock(call)).toBeDefined();
  };

  context("고른 네모의 상세를 닫고 화살표와 Enter를 누른 경우", () => {
    it("같은 작업의 다음 행동과 다음 막힘으로 옮기고, Enter를 누를 때 상세가 열린다", async () => {
      await openAt(`${SHOP}?work=all&action=list-07`);
      await findDetail();
      await press("닫기");
      await waitFor(() => {
        expect(searchValue("action")).toBeNull();
      });
      await expectCurrent("list-07");

      await userEvent.keyboard("{ArrowRight}");
      await expectCurrent("list-ask");
      await userEvent.keyboard("{ArrowDown}");
      await expectCurrent("list-08");
      expect(searchValue("action")).toBeNull();
      expect(screen.queryByRole("complementary", { name: "상세" })).toBeNull();

      await userEvent.keyboard("{Enter}");
      await waitFor(() => {
        expect(searchValue("action")).toBe("list-08");
      });
      expect(plainText(await findDetail())).toContain(
        `시각${secondsOf("list-08")}`,
      );
    });
  });

  context("상세가 열려 있는 경우", () => {
    it("화살표가 고른 행동도 바꾼다", async () => {
      await openAt(`${SHOP}?work=all&action=list-08`);
      await findDetail();
      await focusFloor();
      await userEvent.keyboard("{ArrowDown}");

      await waitFor(() => {
        expect(searchValue("action")).toBe("list-09");
      });
      expect(plainText(await findDetail())).toContain(
        `시각${secondsOf("list-09")}`,
      );
      await expectCurrent("list-09");
    });
  });

  context("고른 행동 없이 초점을 둔 경우", () => {
    it("보는 때에 가장 가까운 행동에서 시작하고, 작업을 바꾸면 그 작업에서 시작한다", async () => {
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}`);
      await focusFloor();
      await expectCurrent("list-07");
      await userEvent.keyboard("{ArrowLeft}");
      await expectCurrent("list-06");

      await pickWork(/shop-cart-total/);
      await waitFor(() => {
        expect(searchValue("work")).toBe("work-cart");
      });
      await focusFloor();
      await expectCurrent("cart-04");
      await userEvent.keyboard("{ArrowRight}");
      await expectCurrent("cart-help-02");
    });
  });

  context("다음 행동이 화면 안인 경우와 밖인 경우", () => {
    it("안이면 보던 때를 두고, 밖이면 그 때가 보이게 옮긴다", async () => {
      const halfMs = 30_000;
      await openAt(
        `${SHOP}?work=all&${centeredAt("list-07")}&span=${halfMs * 2}`,
      );
      await focusFloor();
      await userEvent.keyboard("{ArrowRight}");
      await expectCurrent("list-ask");
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-07"));

      await userEvent.keyboard("{ArrowDown}");
      await expectCurrent("list-08");
      const blockedMs = Number(centeredAt("list-08").slice(3));
      await waitFor(() => {
        expect(
          Math.abs(Number(searchValue("at")) - blockedMs),
        ).toBeLessThanOrEqual(halfMs);
      });
      expect(searchValue("span")).toBe(String(halfMs * 2));
    });
  });

  context("지금 행동을 두고 보는 때를 멀리 옮긴 경우", () => {
    it("Enter를 누르면 그 행동의 상세를 열고 그 때를 보인다", async () => {
      const halfMs = 30_000;
      await openAt(
        `${SHOP}?work=all&${centeredAt("list-07")}&span=${halfMs * 2}`,
      );
      await focusFloor();
      await userEvent.keyboard("{ArrowRight}");
      await expectCurrent("list-ask");
      const askedMs = Number(centeredAt("list-ask").slice(3));
      const map = await screen.findByRole("slider", { name: "보는 때" });
      act(() => map.focus());
      await userEvent.keyboard("{ArrowRight>8/}");
      await waitFor(() => {
        expect(Number(searchValue("at")) - askedMs).toBeGreaterThan(halfMs);
      });

      await focusFloor();
      await expectCurrent("list-ask");
      await userEvent.keyboard("{Enter}");
      await waitFor(() => {
        expect(searchValue("action")).toBe("list-ask");
      });
      expect(Math.abs(Number(searchValue("at")) - askedMs)).toBeLessThanOrEqual(
        halfMs,
      );
    });
  });

  it("타임라인은 초점 자리 하나이고, 지금 행동의 단계와 막힘까지 읽는다", async () => {
    await openAt(`${SHOP}?work=all&${centeredAt("list-09")}`);
    const floor = await focusFloor();
    await expectCurrent("list-09");

    expect(floor.getAttribute("tabindex")).toBe("0");
    const inside = within(floor).getAllByRole("button");
    expect(inside.length).toBeGreaterThan(0);
    expect(inside.filter(({ tabIndex }) => tabIndex >= 0)).toEqual([]);
    const name = await currentName();
    expect(name).toContain("구현");
    expect(name).toContain("sample-commit-guard 또 막힘");
  });

  context("화살표를 Alt · Ctrl · Meta와 같이 누른 경우", () => {
    it("옮기지 않는다", async () => {
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}`);
      await focusFloor();
      await expectCurrent("list-07");
      await userEvent.keyboard(
        "{Alt>}{ArrowRight}{/Alt}{Control>}{ArrowRight}{/Control}{Meta>}{ArrowRight}{/Meta}",
      );

      await expectCurrent("list-07");
    });
  });

  context("작은 지도에 초점이 있는 경우", () => {
    it("화살표가 보는 때만 옮기고 고른 행동을 바꾸지 않는다", async () => {
      await openAt(`${SHOP}?work=all&action=list-08&${centeredAt("list-08")}`);
      await findDetail();
      const map = await screen.findByRole("slider", { name: "보는 때" });
      act(() => map.focus());
      await userEvent.keyboard("{ArrowRight}");

      await waitFor(() => {
        expect(`at=${searchValue("at")}`).not.toBe(centeredAt("list-08"));
      });
      expect(searchValue("action")).toBe("list-08");
    });
  });

  it("키 조작 안내에 타임라인의 키와 그림을 읽는 법을 쓴다", async () => {
    await openAt(SHOP);
    await findFloor();
    await press("키 조작 안내");
    const text = (await screen.findByRole("dialog", { name: "키 조작" }))
      .textContent;

    for (const word of [
      "앞뒤 행동으로 옮기기",
      "앞뒤 막힘으로 옮기기",
      "상세 열기",
      "왼쪽은 돈 시간, 오른쪽은 다음 행동까지",
      "같은 훅에 또 막힘",
      "커밋",
      "PR · 머지",
    ]) {
      expect(text).toContain(word);
    }
  });
});

describe("기록이 바뀌었다는 알림", () => {
  const running: DayResponse = {
    ...sampleDay,
    works: sampleDay.works.map((work) =>
      work.key === "work-cart" ? { ...work, running: true } : work,
    ),
  };
  const [lastAction] = sampleDay.actions.slice(-1);
  if (!lastAction) throw new Error("견본에 행동이 없다");
  const lastMs = Date.parse(lastAction.startedAt);
  const NEW_MS = lastMs + 230_000;
  /** 화면의 반보다 뒤에 시작한 행동이 하나 붙은 답이다. */
  const grown: DayResponse = {
    ...running,
    actions: [
      ...running.actions.slice(0, -1),
      { ...lastAction, endedAt: new Date(lastMs + 5000).toISOString() },
      {
        ...lastAction,
        call: "cart-09",
        message: "msg-cart-09",
        targetName: "new.ts",
        tool: "Edit",
        startedAt: new Date(NEW_MS).toISOString(),
      },
    ],
    measured: {
      ...running.measured,
      readAt: new Date(NEW_MS + 10_000).toISOString(),
    },
  };
  const AT_END = `${SHOP}?work=work-cart&${centeredAt("cart-08")}`;
  /** 「도는 중」과 그 앞의 점선까지의 폭이다. */
  const RUNNING_TEXT_X = 56;

  /** 부를 때마다 `answer`를 부르고 세는 서버다. */
  const serveCounted = () => {
    const live = {
      answer: (): DayResponse | null | Promise<DayResponse> => running,
      days: 0,
      activities: 0,
    };
    server.use(
      dayHandlers.changingDay("sample-shop", LAST_DAY, () => {
        live.days += 1;

        return live.answer();
      }),
      dayHandlers.activity("sample-shop", LAST_DAY, sampleActivity, () => {
        live.activities += 1;
      }),
    );

    return live;
  };
  const listening = () => {
    const [source, ...others] = FakeEventSource.live;
    if (!source) throw new Error("알림을 듣지 않는다");
    expect(others).toEqual([]);

    return source;
  };
  const openLive = async (path: string) => {
    const live = serveCounted();
    await openAt(path);
    await findFloor();
    await findStrip();
    await waitFor(() => {
      expect(live.activities).toBe(1);
    });
    act(() => listening().connect());

    return live;
  };
  const notify = (projects: string[]) =>
    act(() => listening().send(JSON.stringify({ projects })));
  /** 더 부르지 않는 것을 보려고 부를 틈을 준다. */
  const settle = () =>
    act(() => new Promise<void>((done) => setTimeout(done, 50)));
  const newButton = () => screen.queryByRole("button", { name: /^새 행동/ });

  context("타임라인을 열었다가 떠난 경우", () => {
    it("열린 동안 하나를 듣고, 떠난 뒤에는 닫는다", async () => {
      await openLive(AT_END);
      expect(listening().url).toBe("/api/events");
      cleanup();

      expect(FakeEventSource.live).toEqual([]);
    });
  });

  context("다른 프로젝트의 알림이나 깨진 알림이 온 경우", () => {
    it("다시 받지 않는다", async () => {
      const live = await openLive(AT_END);
      notify(["sample-notes"]);
      act(() => {
        listening().send("깨진 글");
        listening().send(JSON.stringify({ project: "sample-shop" }));
      });
      await settle();

      expect(live).toMatchObject({ days: 1, activities: 1 });
    });
  });

  context("연 프로젝트가 든 알림이 온 경우", () => {
    it("하루와 날마다의 수를 다시 받는다", async () => {
      const live = await openLive(AT_END);
      notify(["sample-notes", "sample-shop"]);

      await waitFor(() => {
        expect(live).toMatchObject({ days: 2, activities: 2 });
      });
    });
  });

  context("하루의 끝을 보고 있는 경우", () => {
    it("새 행동이 붙으면 그 행동이 보이게 따라간다", async () => {
      const live = await openLive(AT_END);
      live.answer = () => grown;
      notify(["sample-shop"]);

      expect(
        await within(await findFloor()).findByRole("button", {
          name: /^고치기 new\.ts/,
        }),
      ).toBeDefined();
      await waitFor(() => {
        expect(
          Math.abs(Number(searchValue("at")) - NEW_MS),
        ).toBeLessThanOrEqual(120_000);
      });
      expect(newButton()).toBeNull();
    });
  });

  context("처음 연 범위를 그대로 보고 있는 경우", () => {
    it("범위를 두고 새 행동의 수를 알린다", async () => {
      const live = await openLive(`${SHOP}?work=work-cart`);
      const findPlaces = () =>
        Promise.all(
          ["cart-01", "cart-08"].map(
            async (call) => (await findBlock(call))?.style.left,
          ),
        );
      const places = await findPlaces();
      expect(places).not.toContain(undefined);
      live.answer = () => grown;
      notify(["sample-shop"]);

      expect(
        await screen.findByRole("button", { name: "새 행동 1개" }),
      ).toBeDefined();
      expect(await findPlaces()).toEqual(places);
      expect(searchValue("at")).toBeNull();
    });
  });

  context("화면을 열어 둔 채 날이 넘어간 경우", () => {
    it("연 날은 그대로 두고, 날짜 띠에 새 날이 생겨 그날의 행동을 열 수 있다", async () => {
      const nextDay = "2026-12-02";
      const startedAt = new Date(2026, 11, 2, 0, 5).toISOString();
      const readAt = new Date(2026, 11, 2, 0, 6).toISOString();
      const live = await openLive(AT_END);
      live.answer = () => ({
        ...running,
        measured: { ...running.measured, readAt },
      });
      server.use(
        dayHandlers.day("sample-shop", nextDay, {
          ...running,
          day: nextDay,
          actions: [
            {
              ...lastAction,
              call: "cart-next-day",
              tool: "Edit",
              targetName: "next.ts",
              startedAt,
            },
          ],
          instructions: [],
          measured: { ...running.measured, readAt },
        }),
      );
      notify(["sample-shop"]);
      await waitFor(() => {
        expect(live.days).toBe(2);
      });
      await settle();
      expect(await stripText()).toMatch(/^12-01/);

      await pressOnStrip("{ArrowRight}");
      expect(await stripText()).toMatch(/^12-02/);
      expect(
        await screen.findByRole("button", { name: /^고치기 next\.ts/ }),
      ).toBeDefined();
      expect(searchValue("day")).toBe(nextDay);
    });
  });

  context("날이 넘어간 뒤 창으로 돌아온 경우", () => {
    it("주소에 날이 없어도 처음 연 날을 지키고, 새 날은 날짜 띠에서 연다", async () => {
      const nextDay = "2026-12-02";
      const readAt = new Date(2026, 11, 2, 0, 6).toISOString();
      const live = await openLive(SHOP);
      let lists = 0;
      server.use(
        dayHandlers.projects(
          {
            projects: sampleProjects.projects.map((project) =>
              project.key === "sample-shop"
                ? { ...project, lastDay: nextDay }
                : project,
            ),
            measured: { ...sampleProjects.measured, readAt },
          },
          () => {
            lists += 1;
          },
        ),
        serveEmptyDay("sample-shop", nextDay),
      );
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await waitFor(() => {
        expect({ lists, days: live.days }).toEqual({ lists: 1, days: 2 });
      });
      await settle();
      expect(searchValue("day")).toBeNull();
      expect(await stripText()).toMatch(/^12-01/);

      await pressOnStrip("{ArrowRight}");
      expect(await screen.findByText("12-02에 한 작업 없음")).toBeDefined();
    });
  });

  context("탭이 가려진 경우", () => {
    const setVisibility = (state: DocumentVisibilityState) =>
      act(() => {
        vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
        document.dispatchEvent(
          new Event("visibilitychange", { bubbles: true }),
        );
      });

    it("듣기를 끊고, 돌아오면 다시 듣고 그 사이의 것을 한 번 받는다", async () => {
      const live = await openLive(AT_END);
      setVisibility("hidden");
      expect(FakeEventSource.live).toEqual([]);

      setVisibility("visible");
      const source = listening();
      await settle();
      const before = live.days;
      act(() => source.connect());
      await waitFor(() => {
        expect(live.days).toBe(before + 1);
      });
      await settle();
      expect(live.days).toBe(before + 1);

      notify(["sample-shop"]);
      await waitFor(() => {
        expect(live.days).toBe(before + 2);
      });
    });

    it("다시 이으려고 기다리던 중에 가려지면 잇지 않는다", async () => {
      await openLive(AT_END);
      act(() => listening().refuse());
      setVisibility("hidden");
      await act(() => new Promise<void>((done) => setTimeout(done, 1100)));

      expect(FakeEventSource.live).toEqual([]);
    });
  });

  context("다른 때를 보고 있는 경우", () => {
    it("보던 때를 두고 새 행동의 수를 알리고, 누르면 끝으로 간다", async () => {
      const live = await openLive(
        `${SHOP}?work=work-cart&${centeredAt("cart-04")}`,
      );
      live.answer = () => grown;
      notify(["sample-shop"]);
      const button = await screen.findByRole("button", {
        name: "새 행동 1개",
      });
      expect(`at=${searchValue("at")}`).toBe(centeredAt("cart-04"));

      await userEvent.click(button);
      expect(
        await within(await findFloor()).findByRole("button", {
          name: /^고치기 new\.ts/,
        }),
      ).toBeDefined();
      await waitFor(() => {
        expect(newButton()).toBeNull();
      });
    });
  });

  context("끝에 있지만 네모를 고른 경우", () => {
    it("보던 때와 고른 행동을 두고 새 행동의 수를 알린다", async () => {
      const live = await openLive(`${AT_END}&action=cart-08`);
      await findDetail();
      live.answer = () => grown;
      notify(["sample-shop"]);

      expect(
        await screen.findByRole("button", { name: "새 행동 1개" }),
      ).toBeDefined();
      expect(`at=${searchValue("at")}`).toBe(centeredAt("cart-08"));
      expect(searchValue("action")).toBe("cart-08");
      expect(await findDetail()).toBeDefined();
    });
  });

  context("다시 받는 동안 알림이 여러 번 온 경우", () => {
    it("받는 중이라고 하지 않고, 끝난 뒤 한 번만 더 받는다", async () => {
      const live = await openLive(AT_END);
      let release: () => void = () => undefined;
      const held = new Promise<void>((done) => {
        release = done;
      });
      live.answer = async () => {
        await held;

        return running;
      };
      notify(["sample-shop"]);
      await waitFor(() => {
        expect(live.days).toBe(2);
      });
      notify(["sample-shop"]);
      notify(["sample-shop"]);
      await settle();
      expect(live.days).toBe(2);
      expect(screen.queryByText("받는 중")).toBeNull();

      live.answer = () => grown;
      release();
      await waitFor(() => {
        expect(live.days).toBe(3);
      });
      await settle();
      expect(live.days).toBe(3);
      expect(screen.queryByText("받는 중")).toBeNull();
    });
  });

  context("다시 받기가 실패한 경우", () => {
    it("앞의 값을 두고 마지막으로 받은 때를 보이고, 다음 알림에 받으면 지운다", async () => {
      const live = await openLive(AT_END);
      live.answer = () => null;
      notify(["sample-shop"]);
      expect(await screen.findByText(/^마지막 \d{2}-\d{2}/)).toBeDefined();
      expect(await findFloor()).toBeDefined();

      live.answer = () => running;
      notify(["sample-shop"]);
      await waitFor(() => {
        expect(screen.queryByText(/^마지막 \d{2}-\d{2}/)).toBeNull();
      });
    });
  });

  context("연결이 끊긴 경우", () => {
    it("다시 이어지면 그 사이의 것을 한 번 받는다", async () => {
      const live = await openLive(AT_END);
      await settle();
      expect(live.days).toBe(1);
      act(() => {
        listening().drop();
        listening().connect();
      });

      await waitFor(() => {
        expect(live.days).toBe(2);
      });
      await settle();
      expect(live.days).toBe(2);
    });

    it("서버가 오류로 닫았으면 새로 열고, 이어지면 한 번 받는다", async () => {
      const live = await openLive(AT_END);
      act(() => listening().refuse());
      await waitFor(
        () => {
          expect(FakeEventSource.live).toHaveLength(1);
        },
        { timeout: 3000 },
      );
      act(() => listening().connect());

      await waitFor(() => {
        expect(live.days).toBe(2);
      });
    });
  });

  context("도는 작업을 처음 연 경우", () => {
    it("도는 중이라는 글까지 화면에 든다", async () => {
      await openLive(`${SHOP}?work=work-cart`);
      const text = await within(await findFloor()).findByText("도는 중");

      expect(Number.parseFloat(text.style.left)).toBeLessThanOrEqual(
        FLOOR_X - RUNNING_TEXT_X,
      );
    });
  });

  it("도는 작업의 마지막 네모 뒤에만 도는 중이라고 쓴다", async () => {
    await openLive(`${SHOP}?work=all&${centeredAt("cart-08")}`);
    expect(
      await within(await findFloor()).findAllByText("도는 중"),
    ).toHaveLength(1);
    cleanup();

    server.use(dayHandlers.day("sample-shop", LAST_DAY, sampleDay));
    await openAt(`${SHOP}?work=all&${centeredAt("cart-08")}`);
    await waitFor(async () => {
      expect(await findBlock("cart-08")).toBeDefined();
    });
    expect(screen.queryByText("도는 중")).toBeNull();
  });
});

describe("고른 작업의 할 일과 이유", () => {
  const CART = `${SHOP}?work=work-cart`;
  const OPEN = "할 일과 이유 보기";
  const CLOSE = "할 일과 이유 닫기";
  const moment = (at: string | undefined) => formatMoment(Date.parse(at ?? ""));
  const [dayOne, dayTwo, dayThree] = sampleStages.days;
  const [design, implement, designAgain, review] = sampleStages.starts;
  const serveStages = () =>
    server.use(
      dayHandlers.workStages("sample-shop", "work-cart", sampleStages),
    );
  const findPanel = () => screen.findByRole("region", { name: "할 일과 이유" });
  /** 작업의 마지막 행동이 앞날의 끝과 같은 때에 시작하도록 옮긴 하루다. */
  const dayBefore = () => {
    const lastMs = Number(centeredAt("cart-08").slice(3));
    const shiftMs = Date.parse(dayOne?.endedAt ?? "") - lastMs;
    const shifted: unknown = JSON.parse(
      JSON.stringify(sampleDay),
      (_key, value: unknown) =>
        typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)
          ? new Date(Date.parse(value) + shiftMs).toISOString()
          : value,
    );

    return { ...(shifted as typeof sampleDay), day: DAY_BEFORE };
  };
  const queryPanel = () =>
    screen.queryByRole("region", { name: "할 일과 이유" });

  context("단추를 누른 경우", () => {
    it("단계마다 시작한 때와 가장 늦은 할 일과 이유를 보이고, 다시 누르면 닫는다", async () => {
      serveStages();
      await openAt(CART);
      const button = await screen.findByRole("button", { name: OPEN });
      expect(button.getAttribute("aria-expanded")).toBe("false");
      expect(queryPanel()).toBeNull();
      await userEvent.click(button);

      expect(
        within(await findPanel())
          .getAllByRole("listitem")
          .map(plainText),
      ).toEqual(
        [
          `설계 처음 ${moment(design?.at)} 다시 ${moment(designAgain?.at)} 할 일 합계를 서버에서 센다 이유 화면마다 따로 세면 어긋난다`,
          `구현 ${moment(implement?.at)} 할 일 할 일 없음 이유 이유 없음`,
          `리뷰 ${moment(review?.at)} 할 일 가림 이유 끝을 본다`,
        ].map((text) => text.replaceAll(/\s/g, "")),
      );
      const close = screen.getByRole("button", { name: CLOSE });
      expect(close.getAttribute("aria-expanded")).toBe("true");
      await userEvent.click(close);
      expect(queryPanel()).toBeNull();
    });
  });

  it.each([
    ["할 일 없음", /적지 않고 넘어갔다/],
    ["이유 없음", /적지 않고 넘어갔다/],
    ["가림", /비밀값 꼴이라 적지 않았다/],
  ])("%s에 올리면 뜻을 보인다", async (word, meaning) => {
    serveStages();
    await openAt(CART);
    await press(OPEN);
    await userEvent.hover(within(await findPanel()).getByText(word));

    expect((await screen.findByRole("tooltip")).textContent).toMatch(meaning);
  });

  context("모든 작업을 고른 경우", () => {
    it("단추를 두지 않고 부르지도 않는다", async () => {
      let asked = 0;
      server.use(
        dayHandlers.noStages(() => {
          asked += 1;
        }),
      );
      await openAt(`${SHOP}?work=all`);
      await findFloor();
      await act(() => new Promise<void>((done) => setTimeout(done, 50)));

      expect(screen.queryByRole("button", { name: OPEN })).toBeNull();
      expect(asked).toBe(0);
    });
  });

  context("단계를 적은 줄이 없는 작업으로 바꾼 경우", () => {
    it("단추와 칸이 없어지고, 돌아오면 열린 채로 보인다", async () => {
      serveStages();
      await openAt(CART);
      await press(OPEN);
      await findPanel();
      await pickWork(/^목록에 거르기 더하기/);
      await waitFor(() => {
        expect(queryPanel()).toBeNull();
      });
      expect(
        screen.queryByRole("button", { name: /^할 일과 이유/ }),
      ).toBeNull();

      await pickWork(/^shop-cart-total/);
      expect(await findPanel()).toBeDefined();
    });
  });

  context("받지 못한 경우", () => {
    it("까닭을 보이고 바닥은 그대로 두고, 다시 시도하면 단추가 보인다", async () => {
      serveStages();
      server.use(dayHandlers.failedStages("sample-shop", "work-cart"));
      await openAt(CART);
      expect(
        await screen.findByText(/할 일과 이유를 받지 못했다/),
      ).toBeDefined();
      expect(await findFloor()).toBeDefined();
      expect(screen.queryByRole("button", { name: /에서 이어짐$/ })).toBeNull();
      await press("다시 시도");

      expect(await screen.findByRole("button", { name: OPEN })).toBeDefined();
      expect(screen.queryByText(/할 일과 이유를 받지 못했다/)).toBeNull();
    });
  });

  context("여러 날에 걸친 작업인 경우", () => {
    it("작업의 때에 날짜를 쓰고, 날짜 띠에서 그 작업의 날이라고 알린다", async () => {
      serveStages();
      await openAt(CART);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "이 작업의 때에 맞춤" })
            .textContent,
        ).toBe(`${moment(dayOne?.startedAt)} – ${moment(dayThree?.endedAt)}`);
      });
      expect(await stripText()).toMatch(/ · 고른 작업의 날$/);

      await pickWork(/^목록에 거르기 더하기/);
      await waitFor(async () => {
        expect(await stripText()).not.toMatch(/고른 작업의 날/);
      });
      expect(
        screen.getByRole("button", { name: "이 작업의 때에 맞춤" }).textContent,
      ).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);
    });

    it("앞뒤로 이어진 때를 보이고, 누르면 할 일과 이유를 연 채로 그 날의 그 작업을 그때로 연다", async () => {
      serveStages();
      server.use(dayHandlers.day("sample-shop", DAY_BEFORE, dayBefore()));
      await openAt(`${CART}&${centeredAt("cart-08")}`);
      expect(
        await within(await findFloor()).findByRole("button", {
          name: `${moment(dayThree?.startedAt)} 에 이어짐`,
        }),
      ).toBeDefined();
      cleanup();

      await openAt(`${CART}&${centeredAt("cart-help-01")}`);
      await press(OPEN);
      await userEvent.click(
        await within(await findFloor()).findByRole("button", {
          name: `${moment(dayOne?.endedAt)} 에서 이어짐`,
        }),
      );

      expect(
        await within(await findFloor()).findByRole("button", {
          name: `${moment(dayTwo?.startedAt)} 에 이어짐`,
        }),
      ).toBeDefined();
      expect(searchValue("day")).toBe(DAY_BEFORE);
      expect(searchValue("work")).toBe("work-cart");
      expect(searchValue("at")).toBe(String(Date.parse(dayOne?.endedAt ?? "")));
      expect(await findPanel()).toBeDefined();
      await waitFor(async () => {
        expect(document.activeElement).toBe(await findFloor());
      });
    });
  });
});

describe("막힘 표시 옆의 글", () => {
  const HOOK = "sample-commit-guard";
  const openNear = async () => {
    await openAt(`${SHOP}?work=work-list&${centeredAt("list-08")}&span=120000`);

    return within(await findFloor());
  };

  it("처음 막힌 표시에는 훅의 이름을, 또 막힌 표시에는 또 막힘을 쓴다", async () => {
    const floor = await openNear();

    expect(floor.getByText(HOOK)).toBeDefined();
    expect(floor.getByText("또 막힘")).toBeDefined();
  });

  it("고르지 않은 작업의 표시에는 쓰지 않는다", async () => {
    const floor = await openNear();
    expect(floor.getByText(HOOK)).toBeDefined();
    await pickWork(/^shop-cart-total/);
    await waitFor(() => {
      expect(searchValue("work")).toBe("work-cart");
    });

    expect(floor.getByRole("button", { name: `${HOOK} 막힘` })).toBeDefined();
    expect(floor.queryByText(HOOK)).toBeNull();
    expect(floor.queryByText("또 막힘")).toBeNull();
  });

  context("다음 표시와 겹치는 경우", () => {
    it("이름을 뺀다", async () => {
      const floor = await openNear();
      expect(floor.getByText(HOOK)).toBeDefined();
      await press("한 화면에 맞춤");

      await waitFor(() => {
        expect(floor.queryByText(HOOK)).toBeNull();
      });
      expect(floor.getByRole("button", { name: `${HOOK} 막힘` })).toBeDefined();
    });
  });

  it("묶인 표시에는 수만 쓴다", async () => {
    const soon = Number(centeredAt("list-08").slice(3)) + 10_000;
    server.use(
      dayHandlers.day("sample-shop", LAST_DAY, {
        ...sampleDay,
        actions: sampleDay.actions.map((action) =>
          action.call === "list-09"
            ? {
                ...action,
                startedAt: new Date(soon).toISOString(),
                endedAt: new Date(soon + 1000).toISOString(),
              }
            : action,
        ),
      }),
    );
    const floor = await openNear();
    expect(floor.getByText("또 막힘")).toBeDefined();
    await press("한 화면에 맞춤");
    const mark = await floor.findByRole("button", {
      name: `${HOOK} 또 막힘 2번`,
    });

    expect(mark.textContent).toBe("2");
    expect(floor.queryByText(HOOK)).toBeNull();
    expect(floor.queryByText("또 막힘")).toBeNull();
  });
});

describe("행동이 0인 단계의 줄", () => {
  const laneOf = async (name: string) => {
    const [lanes] = within(await findBoard()).getAllByRole("list");
    if (!lanes) throw new Error("단계 칸의 목록이 없다");
    const rows = within(lanes).getAllByRole("listitem");
    const index = rows.findIndex(({ textContent }) =>
      textContent.startsWith(name),
    );
    const heights = rows.map(({ style }) => Number.parseFloat(style.height));
    const topY = heights.slice(0, index).reduce((sum, y) => sum + y, 0);

    return { topY, heightY: heights[index] ?? 0 };
  };
  const heightOf = async (name: string) => (await laneOf(name)).heightY;
  const EMPTY = ["리뷰", "회고", "마무리"];
  const allHeights = async () =>
    Promise.all(["설계", "계획", "구현", ...EMPTY, "단계 모름"].map(heightOf));

  it("행동이 있는 단계보다 얇고 이름과 수가 보이며, 보는 때와 길이에 상관없이 높이가 같다", async () => {
    server.use(
      dayHandlers.day("sample-shop", LAST_DAY, {
        ...sampleDay,
        actions: sampleDay.actions.filter(
          ({ stage }) => !["review", "retro", "wrap-up"].includes(stage),
        ),
      }),
    );
    await openAt(`${SHOP}?work=all`);
    await findFloor();
    const before = await allHeights();
    for (const name of EMPTY) {
      expect(await heightOf(name)).toBeLessThan(await heightOf("계획"));
      expect(laneTexts(await findBoard())).toContain(`${name}행동0`);
    }

    await press("한 화면에 맞춤");
    expect(await allHeights()).toEqual(before);
  });

  it("고른 작업의 수로 가르고, 다른 작업의 흐린 네모가 놓인 줄은 지킨다", async () => {
    await openAt(`${SHOP}?work=work-cart`);
    await findFloor();
    await press("한 화면에 맞춤");
    const plan = await laneOf("계획");
    expect(laneTexts(await findBoard())).toContain("계획행동0");
    expect(plan.heightY).toBeLessThan(await heightOf("구현"));
    expect(laneTexts(await findBoard())).toContain("설계행동0");
    expect(await heightOf("설계")).toBeGreaterThan(plan.heightY);
    const block = within(await findFloor()).getByRole("button", {
      name: /step1\.md/,
    });
    const blockY = Number.parseFloat(block.style.top);
    expect(blockY).toBeGreaterThanOrEqual(plan.topY);
    expect(blockY + Number.parseFloat(block.style.height)).toBeLessThanOrEqual(
      plan.topY + plan.heightY,
    );

    await pickWork(/^목록에 거르기 더하기/);
    await waitFor(async () => {
      expect(await heightOf("계획")).toBeGreaterThan(plan.heightY);
    });
  });

  context("규칙 위반이 있는 경우", () => {
    it("얇게 두지 않는다", async () => {
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          violations: [
            {
              work: "work-cart",
              stage: "plan",
              at: sampleDay.measured.readAt,
              rule: "sample-rule",
            },
          ],
        }),
      );
      await openAt(`${SHOP}?work=work-cart`);
      await findFloor();

      expect(await heightOf("계획")).toBeGreaterThan(await heightOf("회고"));
    });
  });
});

describe("규칙 위반의 수", () => {
  const at = sampleDay.measured.readAt;
  const violations: DayResponse["violations"] = [
    { work: "work-list", stage: "implement", at, rule: "sample-rule" },
    { work: "work-list", stage: "implement", at, rule: "other-rule" },
    { work: "work-cart", stage: "plan", at, rule: "sample-rule" },
    { work: null, stage: "plan", at, rule: "sample-rule" },
  ];
  const serveViolations = (over: Partial<DayResponse> = {}) =>
    server.use(
      dayHandlers.day("sample-shop", LAST_DAY, {
        ...sampleDay,
        violations,
        ...over,
      }),
    );
  const lanes = async () => laneTexts(await findBoard()).join(" ");

  it("고른 작업의 수를 그날의 수와 함께 보이고, 막음에는 더하지 않는다", async () => {
    serveViolations();
    await openAt(`${SHOP}?work=work-list`);
    await findFloor();
    expect(groupText("규칙 위반")).toContain("2/4");
    expect(groupText("훅 막음")).toContain("2/2");
    expect(await lanes()).toMatch(/구현행동6막힘2·위반2( |$)/);
    expect(await lanes()).not.toMatch(/계획행동2위반/);

    await pickWork(/^shop-cart-total/);
    await waitFor(() => {
      expect(groupText("규칙 위반")).toContain("1/4");
    });
    expect(await lanes()).toMatch(/계획행동0위반1( |$)/);
    expect(await lanes()).not.toMatch(/구현행동6[^ ]*위반/);

    await pickWork(/^모든 작업/);
    await waitFor(() => {
      expect(groupText("규칙 위반")).toMatch(/(?<!\/)4$/);
    });
    expect(await lanes()).toMatch(/계획행동2위반2( |$)/);
  });

  context("폭이 좁아 이름을 뺀 표시에 올리거나 초점을 둔 경우", () => {
    it("이름을 보인다", async () => {
      serveViolations();
      await openAt(SHOP);
      await findFloor();
      await userEvent.hover(screen.getByRole("group", { name: "훅 막음" }));
      expect((await screen.findByRole("tooltip")).textContent).toContain(
        "훅 막음",
      );
      await userEvent.unhover(screen.getByRole("group", { name: "훅 막음" }));

      act(() => {
        screen.getByRole("group", { name: "규칙 위반" }).focus();
      });
      await waitFor(() => {
        expect(screen.getByRole("tooltip").textContent).toContain("규칙 위반");
      });
    });
  });

  context("위반의 수에 올린 경우", () => {
    it("작업을 모르는 위반의 수는 그것이 있을 때만 보인다", async () => {
      serveViolations();
      await openAt(SHOP);
      await findFloor();
      await userEvent.hover(screen.getByRole("group", { name: "규칙 위반" }));
      expect((await screen.findByRole("tooltip")).textContent).toContain(
        "작업을 모르는 위반 1",
      );
      cleanup();

      serveViolations({ violations: violations.slice(0, 3) });
      await openAt(SHOP);
      await findFloor();
      await userEvent.hover(screen.getByRole("group", { name: "규칙 위반" }));
      await act(() => new Promise<void>((done) => setTimeout(done, 400)));
      expect(screen.queryByText(/작업을 모르는 위반/)).toBeNull();
    });
  });

  context("단계 기록이 없는 날인 경우", () => {
    it("단계 칸에는 쓰지 않고 위에만 보인다", async () => {
      serveViolations({ hasStageRecord: false });
      await openAt(`${SHOP}?work=all`);
      await findFloor();

      expect(groupText("규칙 위반")).toContain("4");
      expect(await lanes()).not.toContain("위반");
    });
  });
});

describe("커밋과 PR의 표시", () => {
  type Made = (typeof sampleDay.actions)[number]["made"];
  const LIST_ALL = `${SHOP}?work=work-list&${centeredAt("list-12")}&span=1800000`;
  const serveMade = (
    madeOf: Record<string, Made>,
    endedAt: Record<string, string> = {},
  ) =>
    server.use(
      dayHandlers.day("sample-shop", LAST_DAY, {
        ...sampleDay,
        actions: sampleDay.actions.map((action) => ({
          ...action,
          made: madeOf[action.call] ?? [],
          endedAt: endedAt[action.call] ?? action.endedAt,
        })),
      }),
    );
  const endOf = (call: string) =>
    formatClock(
      Date.parse(
        sampleDay.actions.find((action) => action.call === call)?.endedAt ?? "",
      ),
    );
  const madeNames = async () =>
    within(await findFloor())
      .queryAllByRole("button", { name: / · 추정$/ })
      .map((button) => button.getAttribute("aria-label"))
      .toSorted();

  it("고른 작업이 만든 것만 결과가 온 때와 추정이라는 말을 붙여 보인다", async () => {
    serveMade({
      "list-10": ["commit"],
      "cart-05": ["commit"],
      "list-12": ["commit"],
      "list-14": ["pr"],
      "list-15": ["merge"],
    });
    await openAt(LIST_ALL);

    await waitFor(async () => {
      expect(await madeNames()).toEqual(
        [
          `커밋 · ${endOf("list-10")} · 추정`,
          `커밋 · ${endOf("list-12")} · 추정`,
          `PR 만듦 · ${endOf("list-14")} · 추정`,
          `머지 · ${endOf("list-15")} · 추정`,
        ].toSorted(),
      );
    });

    await pickWork(/^shop-cart-total/);
    await waitFor(async () => {
      expect(await madeNames()).toEqual([`커밋 · ${endOf("cart-05")} · 추정`]);
    });

    await pickWork(/^모든 작업/);
    await waitFor(async () => {
      expect(await madeNames()).toEqual([]);
    });
  });

  context("표시를 누른 경우", () => {
    it("그것을 만든 행동의 상세가 열린다", async () => {
      serveMade({ "list-10": ["commit"] });
      await openAt(LIST_ALL);
      await press(`커밋 · ${endOf("list-10")} · 추정`);

      expect(await findDetail()).toBeDefined();
      expect(searchValue("action")).toBe("list-10");
    });
  });

  context("작업의 때에 맞춘 경우", () => {
    it("마지막 행동의 표시까지 바닥 안에 든다", async () => {
      serveMade({ "list-15": ["merge"] });
      await openAt(`${SHOP}?work=work-list`);
      await findFloor();
      await press("이 작업의 때에 맞춤");
      const mark = await screen.findByRole("button", {
        name: `머지 · ${endOf("list-15")} · 추정`,
      });

      expect(Number.parseFloat(mark.style.left) + 24).toBeLessThanOrEqual(1000);
    });
  });

  context("같은 자리에 표시가 여럿인 경우", () => {
    it("같은 것은 수로 묶고, 누르면 마지막 행동이 열린다", async () => {
      serveMade(
        { "list-06": ["commit"], "list-07": ["commit"] },
        {
          "list-06":
            sampleDay.actions.find(({ call }) => call === "list-07")?.endedAt ??
            "",
        },
      );
      await openAt(LIST_ALL);
      await waitFor(async () => {
        expect(await madeNames()).toEqual([
          `커밋 2개 · ${endOf("list-07")} · 추정`,
        ]);
      });
      await press(`커밋 2개 · ${endOf("list-07")} · 추정`);

      expect(await findDetail()).toBeDefined();
      expect(searchValue("action")).toBe("list-07");
    });

    it("다른 것은 따로 보인다", async () => {
      serveMade({ "list-10": ["commit", "pr"] });
      await openAt(LIST_ALL);

      await waitFor(async () => {
        expect(await madeNames()).toEqual(
          [
            `커밋 · ${endOf("list-10")} · 추정`,
            `PR 만듦 · ${endOf("list-10")} · 추정`,
          ].toSorted(),
        );
      });
    });
  });

  it("읽는 법에 두 표시의 뜻이 있다", async () => {
    await openAt(SHOP);

    expect(await screen.findByText("커밋")).toBeDefined();
    expect(screen.getByText("PR · 머지")).toBeDefined();
  });
});

describe("작은 지도", () => {
  const AT_LIST_07 = `${SHOP}?work=all&${centeredAt("list-07")}&span=300000`;
  const findWindow = async () => {
    await findFloor();

    return screen.findByRole("slider", { name: "보는 때" });
  };

  beforeEach(() => {
    Object.assign(Element.prototype, {
      setPointerCapture: () => {},
      hasPointerCapture: () => true,
      releasePointerCapture: () => {},
    });
  });

  afterEach(() => {
    for (const name of [
      "setPointerCapture",
      "hasPointerCapture",
      "releasePointerCapture",
    ]) {
      Reflect.deleteProperty(Element.prototype, name);
    }
  });

  context("하루의 행동이 몇 분뿐인 경우", () => {
    it("눈금에 같은 때를 두 번 쓰지 않는다", async () => {
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          actions: sampleDay.actions.filter(({ call }) =>
            ["list-04", "list-05", "list-06", "list-07"].includes(call),
          ),
        }),
      );
      await openAt(SHOP);
      await findWindow();
      const clocks = within(screen.getByRole("group", { name: "하루의 지도" }))
        .getAllByText(/^\d{2}:\d{2}$/)
        .map(({ textContent }) => textContent);

      expect(clocks).toEqual([...new Set(clocks)]);
    });
  });

  context("창을 오른쪽으로 끈 경우", () => {
    it("끄는 동안 바닥의 풍선에 뒤의 때를 보이고, 손을 떼면 그 때를 주소에 담는다", async () => {
      await openAt(AT_LIST_07);
      const slider = await findWindow();
      const search = window.location.search;
      const beforeMs = Number(searchValue("at"));
      const user = userEvent.setup();
      await user.pointer([
        {
          keys: "[MouseLeft>]",
          target: slider,
          coords: { clientX: 300, clientY: 20 },
        },
        { coords: { clientX: 340, clientY: 20 } },
        { coords: { clientX: 400, clientY: 20 } },
      ]);
      const balloon = within(await findFloor()).getByText(/^\d{2}:\d{2}$/);
      const shown = balloon.textContent;
      expect(window.location.search).toBe(search);
      await user.pointer({ keys: "[/MouseLeft]" });

      await waitFor(() => {
        expect(Number(searchValue("at"))).toBeGreaterThan(beforeMs);
      });
      expect(shown).toBe(formatClock(Number(searchValue("at"))));
      expect(searchValue("span")).toBe("300000");
    });
  });

  context("지도의 빈 곳을 누른 경우", () => {
    it("왼쪽 끝이면 하루의 처음으로 간다", async () => {
      await openAt(AT_LIST_07);
      await findWindow();
      await userEvent.pointer({
        keys: "[MouseLeft]",
        target: screen.getByRole("group", { name: "하루의 지도" }),
        coords: { clientX: 0, clientY: 20 },
      });

      await waitFor(() => {
        expect(`at=${searchValue("at")}`).toBe(centeredAt("list-01"));
      });
    });
  });

  context("창에서 화살표를 누른 경우", () => {
    it("보이는 길이의 4분의 1씩 옮기고 보이는 처음과 끝을 읽는다", async () => {
      await openAt(AT_LIST_07);
      const slider = await findWindow();
      const beforeMs = Number(searchValue("at"));
      act(() => slider.focus());
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => {
        expect(Number(searchValue("at"))).toBe(beforeMs + 75_000);
      });
      expect((await findWindow()).getAttribute("aria-valuetext")).toBe(
        `${formatClock(beforeMs - 75_000)}부터 ${formatClock(beforeMs + 225_000)}까지`,
      );

      await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
      await waitFor(() => {
        expect(Number(searchValue("at"))).toBe(beforeMs - 75_000);
      });
    });
  });
});

describe("타임라인의 위와 아래 줄", () => {
  const isBefore = (first: Element, second: Element) =>
    (first.compareDocumentPosition(second) &
      Node.DOCUMENT_POSITION_FOLLOWING) !==
    0;

  it("날짜 띠 · 막힘의 수 · 작업 고르기 · 확대 · 바닥 · 알림 · 지도의 차례다", async () => {
    await openAt(SHOP);
    const floor = await findFloor();
    const inOrder = [
      await findStrip(),
      screen.getByRole("group", { name: "훅 막음" }),
      screen.getByRole("button", { name: /^작업 고르기/ }),
      screen.getByRole("group", { name: "확대" }),
      floor,
      screen.getByRole("status"),
      await screen.findByRole("group", { name: "하루의 지도" }),
    ];

    for (const [index, element] of inOrder.slice(1).entries()) {
      const previous = inOrder[index];
      expect(previous && isBefore(previous, element)).toBe(true);
    }
  });

  it("바닥의 아래에 네모와 또 막힘의 선을 읽는 법을 쓴다", async () => {
    await openAt(SHOP);
    const floor = await findFloor();

    for (const text of [
      "왼쪽은 돈 시간, 오른쪽은 다음 행동까지",
      "같은 훅에 또 막힘",
    ]) {
      expect(isBefore(floor, screen.getByText(text))).toBe(true);
    }
  });

  context("행동이 없는 날인 경우", () => {
    it("알림의 자리는 비어 있고 읽는 법과 지도는 없다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await screen.findByText("11-30에 한 작업 없음");

      expect(screen.getByRole("status").textContent).toBe("");
      expect(screen.queryByText("같은 훅에 또 막힘")).toBeNull();
      expect(screen.queryByRole("group", { name: "하루의 지도" })).toBeNull();
    });
  });

  context("하루를 받는 중인 경우", () => {
    it("띠는 그 자리에 남고 다른 날을 고를 수 있다", async () => {
      server.use(dayHandlers.silentDay("sample-shop", DAY_BEFORE));
      await openAt(SHOP);
      await findFloor();
      const strip = await findStrip();
      await pressOnStrip("{ArrowLeft}");
      await waitFor(() => {
        expect(searchValue("day")).toBe(DAY_BEFORE);
      });
      expect(screen.queryByRole("group", { name: "훅 막음" })).toBeNull();
      expect(await findStrip()).toBe(strip);

      await pressStripAt(29);
      expect(await findFloor()).toBeDefined();
      expect(document.activeElement).toBe(strip);
    });
  });
});

describe("못 읽은 에이전트 기록이 있는 날", () => {
  it("그 수를 타임라인 위에 보인다", async () => {
    await openAt(SHOP);

    expect(await screen.findByText("못 읽은 에이전트 기록 1")).toBeDefined();
  });
});

describe("화면 위의 알림", () => {
  context("화면 위의 알림을 닫은 경우", () => {
    it("남은 알림의 닫기 단추로, 없으면 본문으로 초점이 간다", async () => {
      server.use(
        ruleHandlers.status({
          ...status,
          index: { ...status.index, problem: "denied" },
        }),
      );
      await openAt(`${SHOP}?work=nowhere`);
      await screen.findByText("주소의 작업을 기록에서 찾지 못했다");
      const [first, second] = await screen.findAllByRole("button", {
        name: "알림 닫기",
      });
      if (!first || !second) throw new Error("알림이 둘이 아니다");
      await userEvent.click(first);

      await waitFor(() => {
        expect(
          screen.getAllByRole("button", { name: "알림 닫기" }),
        ).toHaveLength(1);
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "알림 닫기" }),
        );
      });
      await press("알림 닫기");
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByRole("main"));
      });
    });
  });
});

describe("주소에 담긴 값", () => {
  context("기록에 있는 값인 경우", () => {
    it("주소를 바꾸지 않고 알림도 띄우지 않는다", async () => {
      const [action] = sampleDay.actions;
      const atMs = Date.parse(action?.startedAt ?? "");
      const search = `?day=${LAST_DAY}&work=${action?.work}&action=${action?.call}&at=${atMs}&span=60000`;
      const received: string[] = [];
      server.events.on("response:mocked", ({ request }) => {
        const [, day] = /days\/(.+)$/.exec(request.url) ?? [];
        if (day) received.push(day);
      });
      await openAt(`${SHOP}${search}`);
      await findStrip();
      await waitFor(() => {
        expect(received).toEqual([LAST_DAY]);
      });

      expect(window.location.search).toBe(search);
      expect(screen.queryByText(/기록에서 찾지 못했다/)).toBeNull();
    });
  });

  context("날의 꼴이 틀린 경우", () => {
    it("마지막 날을 연다", async () => {
      server.use(serveEmptyDay("sample-shop", LAST_DAY));
      await openAt(`${SHOP}?day=2026-02-30`);

      expect(await screen.findByText("12-01에 한 작업 없음")).toBeDefined();
    });
  });

  context("모르는 프로젝트인 경우", () => {
    it("가장 늦게까지 일한 프로젝트를 열고 알린다", async () => {
      await openAt("/p/nowhere/timeline");

      expect(await findScreen("sample-shop")).toBeDefined();
      expect(window.location.pathname).toBe(SHOP);
      expect(
        await screen.findByText("주소의 프로젝트를 기록에서 찾지 못했다"),
      ).toBeDefined();
    });
  });

  context("그날에 없는 작업과 행동인 경우", () => {
    it("받은 뒤에만 알리고 주소에서 뺀다", async () => {
      let release = () => {};
      const received = new Promise<void>((resolve) => {
        release = resolve;
      });
      server.use(
        dayHandlers.changingDay("sample-shop", LAST_DAY, async () => {
          await received;

          return sampleDay;
        }),
      );
      await openAt(`${SHOP}?work=nowhere&action=nothing`);
      await findScreen("sample-shop");
      expect(screen.queryByText(/기록에서 찾지 못했다/)).toBeNull();
      release();

      expect(
        await screen.findByText("주소의 작업을 기록에서 찾지 못했다"),
      ).toBeDefined();
      expect(
        screen.getByText("주소의 행동을 기록에서 찾지 못했다"),
      ).toBeDefined();
      await waitFor(() => {
        expect(window.location.search).toBe("");
      });
      expect(
        screen.getByText("주소의 작업을 기록에서 찾지 못했다"),
      ).toBeDefined();
    });
  });
});

describe("[작업]에서 기간을 고르는 화면", () => {
  const periodGroup = () => screen.findByRole("group", { name: "기간" });
  const pickPeriod = async (name: string) =>
    userEvent.click(within(await periodGroup()).getByRole("button", { name }));
  const pickedPeriod = async () =>
    within(await periodGroup())
      .getAllByRole("button", { pressed: true })
      .map(({ textContent }) => textContent);
  const findWorks = () =>
    screen.findByRole("region", { name: "작업의 목록", busy: false });
  const openTab = async (name: string) =>
    userEvent.click(
      within(await screen.findByRole("navigation", { name: "화면" })).getByRole(
        "link",
        { name },
      ),
    );

  context("앞날을 연 타임라인에서 [작업] 탭으로 갔다가 돌아온 경우", () => {
    it("두 화면이 같은 날을 이어받는다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await screen.findByText("11-30에 한 작업 없음");
      await openTab("작업");

      await waitFor(() => {
        expect(window.location.pathname).toBe(WORKS);
      });
      expect(searchValue("day")).toBe(DAY_BEFORE);
      expect(await pickedPeriod()).toEqual(["하루"]);
      expect(tabs()).toEqual(["타임라인", "작업"]);

      await openTab("타임라인");
      await waitFor(() => {
        expect(window.location.pathname).toBe(SHOP);
      });
      expect(searchValue("day")).toBe(DAY_BEFORE);
    });
  });

  context("프로젝트가 여럿인 기록에서 다른 프로젝트를 누른 경우", () => {
    it("그 프로젝트의 [작업]을 연다", async () => {
      await openAt(`${WORKS}?day=${DAY_BEFORE}`);
      await findScreen("sample-shop");
      await userEvent.click(screen.getByRole("link", { name: "sample-notes" }));

      expect(await findScreen("sample-notes")).toBeDefined();
      expect(window.location.pathname).toBe("/p/sample-notes/works");
      expect(await screen.findByText("11-28에 한 작업 없음")).toBeDefined();
    });
  });

  context("주소에 기간과 날이 없는 경우", () => {
    it("작업이 있던 마지막 날 하루를 열고, 그 뒤로는 가지 못한다", async () => {
      await openAt(WORKS);

      expect(await findWorks()).toBeDefined();
      expect(await pickedPeriod()).toEqual(["하루"]);
      expect(screen.getByText("12-01")).toBeDefined();
      expect(isDisabled("뒤 기간")).toBe(true);
      expect(isDisabled("앞 기간")).toBe(false);
    });
  });

  context("7일로 바꾸고 앞으로 간 경우", () => {
    it("기간은 지금 주소를 갈고, 앞으로 가기는 새 주소로 쌓는다", async () => {
      await openAt(WORKS);
      await findWorks();
      const opened = window.history.length;
      await pickPeriod("7일");
      await waitFor(() => {
        expect(searchValue("days")).toBe("7");
      });
      expect(window.history.length).toBe(opened);
      expect(await screen.findByText("11-25 – 12-01")).toBeDefined();

      await press("앞 기간");
      await waitFor(() => {
        expect(searchValue("day")).toBe("2026-11-24");
      });
      expect(window.history.length).toBe(opened + 1);
      expect(searchValue("days")).toBe("7");
      expect(await screen.findByText("11-18 – 11-24")).toBeDefined();
      expect(isDisabled("뒤 기간")).toBe(false);
    });
  });

  context("기간과 작업이 적힌 주소를 연 경우", () => {
    it("그대로 두고, 하루로 바꾸면 작업은 남는다", async () => {
      await openAt(`${WORKS}?days=7&day=${LAST_DAY}&work=work-list`);
      await findWorks();
      expect(await pickedPeriod()).toEqual(["7일"]);
      expect(searchValue("work")).toBe("work-list");
      expect(screen.queryByText(/찾지 못했다/)).toBeNull();

      await pickPeriod("하루");
      await waitFor(async () => {
        expect(await pickedPeriod()).toEqual(["하루"]);
      });
      expect(searchValue("days")).not.toBe("7");
      expect(searchValue("work")).toBe("work-list");
    });
  });

  context("기간을 줄여 고른 작업이 답에서 빠진 경우", () => {
    it("주소에서 빼되, 주소가 틀렸다고 알리지 않는다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          works: samplePeriod.works.slice(1),
        }),
      );
      await openAt(`${WORKS}?days=7&day=${LAST_DAY}&work=work-list`);
      await findWorks();
      await pickPeriod("하루");

      await waitFor(() => {
        expect(searchValue("work")).toBeNull();
      });
      expect(await findWorks()).toBeDefined();
      expect(await pickedPeriod()).toEqual(["하루"]);
      expect(screen.queryByText(/기록에서 찾지 못했다/)).toBeNull();
    });
  });

  context("답에 없는 작업과 꼴이 틀린 기간이 적힌 주소인 경우", () => {
    it("작업은 주소에서 빼고 알리며, 기간은 하루다", async () => {
      await openAt(`${WORKS}?days=3&day=${LAST_DAY}&work=no-such`);

      expect(
        await screen.findByText("주소의 작업을 기록에서 찾지 못했다"),
      ).toBeDefined();
      expect(searchValue("work")).toBeNull();
      expect(await pickedPeriod()).toEqual(["하루"]);
    });
  });

  context("작업이 없는 7일을 고른 경우", () => {
    it("고른 기간을 쓰고, 단추를 누르면 마지막 작업이 있는 날로 끝나는 7일을 연다", async () => {
      await openAt(`${WORKS}?days=7&day=2026-11-20`);
      expect(
        await screen.findByText("11-14 – 11-20에 한 작업 없음"),
      ).toBeDefined();
      await press("마지막 작업이 있는 날로");

      expect(await screen.findByText("11-25 – 12-01")).toBeDefined();
      expect(searchValue("days")).toBe("7");
      expect(await findWorks()).toBeDefined();
    });
  });

  context("기록이 하나도 없는 프로젝트인 경우", () => {
    it("한 작업이 없다고 쓰고 갈 날의 단추를 두지 않는다", async () => {
      await openAt("/p/sample-empty/works");

      expect(await screen.findByText("12-01에 한 작업 없음")).toBeDefined();
      expect(
        screen.queryByRole("button", { name: "마지막 작업이 있는 날로" }),
      ).toBeNull();
    });
  });

  context("답을 받지 못한 경우", () => {
    it("까닭을 보이고, 다시 시도하면 목록을 보인다", async () => {
      server.use(periodHandlers.failedPeriod("sample-shop", 1, LAST_DAY));
      await openAt(WORKS);
      expect(
        await screen.findByText("작업의 목록을 받지 못했다"),
      ).toBeDefined();
      expect(screen.getByText("서버가 기록을 읽지 못했다.")).toBeDefined();
      server.use(periodHandlers.period(samplePeriod));
      await press("다시 시도");

      expect(await findWorks()).toBeDefined();
    });
  });

  context("창으로 돌아와 다시 받다 실패한 경우", () => {
    it("앞의 값을 두고 받은 때와 「다시 시도」를 보인다", async () => {
      await openAt(WORKS);
      await findWorks();
      server.use(periodHandlers.failedPeriod("sample-shop", 1, LAST_DAY));
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(await screen.findByText(/^마지막 \d/)).toBeDefined();
      expect(screen.getByRole("button", { name: "다시 시도" })).toBeDefined();
      expect(await findWorks()).toBeDefined();
    });
  });

  context("답을 기다리는 경우", () => {
    it("받는 중이라고 알리고, 막대 하나의 길이가 보이고, 기간은 고를 수 있다", async () => {
      server.use(periodHandlers.silentPeriod("sample-shop", 1, LAST_DAY));
      await openAt(WORKS);

      const waiting = await screen.findByRole("region", {
        name: "작업의 목록",
        busy: true,
      });
      expect(within(waiting).getByText("30분에 막대 하나")).toBeDefined();
      await pickPeriod("7일");
      expect(await findWorks()).toBeDefined();
    });
  });
});

describe("[작업]의 막히거나 위반한 때", () => {
  const findPlot = () =>
    screen.findByRole("slider", { name: "막히거나 위반한 때" });
  const readAt = async (keys: string) => {
    const plot = await findPlot();
    act(() => plot.focus());
    await userEvent.keyboard(keys);

    return plot.getAttribute("aria-valuetext");
  };
  const totals = async () =>
    (
      await screen.findByRole("group", { name: "기간의 수" })
    ).textContent.replaceAll(/\s/g, "");
  const recordedSince = (text: string) => ({
    blocks: localIso(text),
    violations: localIso(text),
  });

  context("11시에 훅 막음 1번과 규칙 위반 16번이 있는 하루인 경우", () => {
    it("작업과 기준 브랜치의 것을 더한 수를 보인다", async () => {
      await openAt(WORKS);

      expect(await totals()).toBe("훅막음10규칙위반16");
      expect(screen.getByText("30분에 막대 하나")).toBeDefined();
    });

    it("막대에 올리면 때의 범위와 두 수가 풍선에 보인다", async () => {
      await openAt(WORKS);
      await userEvent.pointer({
        target: await findPlot(),
        coords: { clientX: (FLOOR_X / 48) * 22.5, clientY: 20 },
      });

      const words = plainText(await screen.findByRole("tooltip"));
      expect(words).toContain("11:00–11:30");
      expect(words).toContain("훅막음1");
      expect(words).toContain("규칙위반16");
    });

    it("화살표로 칸을 옮기면 같은 것을 읽고 풍선을 연다", async () => {
      await openAt(WORKS);

      expect(await readAt("{Home}")).toBe(
        "00:00 – 00:30 훅 막음 0 규칙 위반 0",
      );
      expect(await readAt(`{Home}${"{ArrowRight}".repeat(22)}`)).toBe(
        "11:00 – 11:30 훅 막음 1 규칙 위반 16",
      );
      expect(plainText(await screen.findByRole("tooltip"))).toContain(
        "11:00–11:30",
      );
      expect(await readAt("{ArrowLeft}")).toMatch(/^10:30 – 11:00 /);
    });
  });

  context("작업을 모르는 위반이 섞인 경우", () => {
    it("수에 더하고, 풍선에 몇 번인지 따로 적는다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          unknownViolations: [
            {
              stage: "plan",
              at: localIso("2026-12-01T11:25:00"),
              rule: "sample-rule-1",
            },
          ],
        }),
      );
      await openAt(WORKS);

      expect(await totals()).toBe("훅막음10규칙위반17");
      expect(await readAt(`{Home}${"{ArrowRight}".repeat(22)}`)).toBe(
        "11:00 – 11:30 훅 막음 1 규칙 위반 17 작업을 모르는 위반 1",
      );
    });
  });

  context("7일의 셋째 날에 기록이 시작된 경우", () => {
    it("그 앞의 칸은 0이 아니라 기록이 없다고 읽는다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          days: 7,
          recordedFrom: recordedSince("2026-11-27T00:00:00"),
        }),
      );
      await openAt(`${WORKS}?days=7`);

      expect(await readAt("{Home}")).toBe("11-25 00:00 – 01:00 기록 없음");
      expect(await readAt(`{Home}${"{ArrowRight}".repeat(48)}`)).toBe(
        "11-27 00:00 – 01:00 훅 막음 0 규칙 위반 0",
      );
      expect(await totals()).toBe("훅막음10규칙위반16");
      expect(screen.getByText("한 시간에 막대 하나")).toBeDefined();
    });
  });

  context("30일을 고른 경우", () => {
    it("하루에 막대 하나이고 날만 읽는다", async () => {
      server.use(periodHandlers.period({ ...samplePeriod, days: 30 }));
      await openAt(`${WORKS}?days=30`);

      expect(await readAt("{End}")).toBe("12-01 훅 막음 10 규칙 위반 16");
      expect(screen.getByText("하루에 막대 하나")).toBeDefined();
    });
  });

  context("기록을 읽은 때가 12시 10분인 경우", () => {
    it("아직 오지 않은 칸으로는 가지 않는다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          measured: {
            ...samplePeriod.measured,
            readAt: localIso("2026-12-01T12:10:00"),
          },
        }),
      );
      await openAt(WORKS);

      expect(await readAt("{End}")).toMatch(/^12:00 – 12:30 /);
      expect(await readAt("{ArrowRight}")).toMatch(/^12:00 – 12:30 /);
    });
  });

  context("고른 기간이 모두 기록 앞인 경우", () => {
    it("수의 자리에 0이 아니라 「기록 없음」을 보인다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          works: samplePeriod.works.map((work) => ({
            ...work,
            drifted: false,
            runs: [],
            violations: [],
          })),
          base: { ...samplePeriod.base, runs: [] },
          recordedFrom: { blocks: null, violations: null },
        }),
      );
      await openAt(WORKS);

      expect(await totals()).toBe("훅막음기록없음규칙위반기록없음");
    });
  });

  context("막음의 기록만 있고 판정의 기록이 없는 경우", () => {
    it("없는 쪽만 「기록 없음」이다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          works: samplePeriod.works.map((work) => ({
            ...work,
            violations: [],
          })),
          recordedFrom: { ...samplePeriod.recordedFrom, violations: null },
        }),
      );
      await openAt(WORKS);

      expect(await totals()).toBe("훅막음10규칙위반기록없음");
      expect(await readAt("{Home}")).toBe(
        "00:00 – 00:30 훅 막음 0 규칙 위반 기록 없음",
      );
    });
  });
});

describe("[작업]의 표", () => {
  const NAMES = samplePeriod.works.map(({ name }) => name);
  const [LIST_NAME = "", CART_NAME = "", SEARCH_NAME = ""] = NAMES;
  const findTable = async () => {
    const region = await screen.findByRole("region", {
      name: "작업의 목록",
      busy: false,
    });

    return within(region);
  };
  const shownWorks = async () =>
    (await findTable())
      .queryAllByRole("row")
      .map(({ textContent }) =>
        NAMES.find((name) => textContent.includes(name)),
      )
      .filter((name) => name !== undefined);
  const rowOf = async (name: string) => {
    const row = (await findTable())
      .getAllByRole("row")
      .find(({ textContent }) => textContent.includes(name));
    if (!row) throw new Error(`표에 ${name}이 없다`);

    return row;
  };
  const basePlace = async () =>
    (await findTable()).getByText("기준 브랜치에서 막힘");

  context("하루인 경우", () => {
    it("작업 여섯이 시작한 차례로 있고, 어긋난 둘에만 「어긋남」이 있다", async () => {
      await openAt(WORKS);

      expect(await shownWorks()).toEqual(NAMES);
      expect(
        (await findTable())
          .getAllByRole("row")
          .filter(({ textContent }) => textContent.includes("어긋남"))
          .map(({ textContent }) =>
            NAMES.find((name) => textContent.includes(name)),
          ),
      ).toEqual([LIST_NAME, CART_NAME]);
      expect(plainText(await rowOf(LIST_NAME))).toContain("3");
      expect(plainText(await rowOf(CART_NAME))).toContain("규칙위반16");
    });
  });

  context("7일인 경우", () => {
    it("어긋난 둘만 펴져 있고, 나머지 두 묶음은 개수와 막힘 수를 보이며 누르면 펴진다", async () => {
      await openAt(`${WORKS}?days=7`);
      expect(await shownWorks()).toEqual([LIST_NAME, CART_NAME]);

      const table = await findTable();
      const blocked = table.getByRole("button", {
        name: /^막혔지만 또 막히지 않음/,
      });
      const calm = table.getByRole("button", { name: /^막힘 없음/ });
      expect(plainText(blocked)).toBe("막혔지만또막히지않음3개4");
      expect(plainText(calm)).toBe("막힘없음1개0");
      expect(blocked.getAttribute("aria-expanded")).toBe("false");

      await userEvent.click(blocked);
      expect(await shownWorks()).toHaveLength(5);
      await userEvent.click(table.getByRole("button", { name: /^막힘 없음/ }));
      expect((await shownWorks()).toSorted()).toEqual(NAMES.toSorted());
    });

    it("어긋난 까닭을 네모의 이름으로 읽는다", async () => {
      await openAt(`${WORKS}?days=7`);
      const reasonsOf = async (name: string) =>
        within(await rowOf(name))
          .getAllByRole("img")
          .map((mark) => mark.getAttribute("aria-label"))
          .filter((label) => label === "또 막힘" || label === "규칙 위반");

      expect(await reasonsOf(LIST_NAME)).toEqual(["또 막힘"]);
      expect(await reasonsOf(CART_NAME)).toEqual(["규칙 위반"]);
      expect(plainText(await rowOf(CART_NAME))).toContain("규칙위반16");
      expect(plainText(await rowOf(LIST_NAME))).not.toContain("규칙위반");
    });
  });

  context("기록이 시작되기 전에 끝난 작업이 있는 경우", () => {
    const countMarkOf = async (name: string) =>
      within(await rowOf(name)).queryByRole("img", { name: "기록 없음" });

    it("하루의 줄에 0이 아니라 「기록 없음」을 보이고, 걸친 작업은 그대로 센다", async () => {
      server.use(periodHandlers.period(lateRecorded(1)));
      await openAt(WORKS);

      expect(await countMarkOf(EARLY_NAME)).not.toBeNull();
      expect(await countMarkOf(LIST_NAME)).toBeNull();
      expect(plainText(await rowOf(LIST_NAME))).toContain("3");
    });

    it("7일의 묶음은 막힘이 없는 것과 기록이 없는 것을 갈라 센다", async () => {
      server.use(periodHandlers.period(lateRecorded(7)));
      await openAt(`${WORKS}?days=7`);
      const calm = (await findTable()).getByRole("button", {
        name: /^막힘 없음/,
      });

      expect(plainText(calm)).toBe("막힘없음1개·기록없음1개0");
      await userEvent.click(calm);
      expect(await countMarkOf(EARLY_NAME)).not.toBeNull();
    });
  });

  context("두 작업의 긴 이름이 앞은 같고 끝만 다른 경우", () => {
    const LONG_NAMES = [
      "feature/order-list-empty-state",
      "feature/order-list-empty-search",
    ];
    const openLong = async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          works: samplePeriod.works.map((work, index) => ({
            ...work,
            name: LONG_NAMES[index] ?? work.name,
          })),
        }),
      );
      await openAt(WORKS);

      return findTable();
    };

    it("줄마다 전체 이름으로 읽힌다", async () => {
      const table = await openLong();

      for (const name of LONG_NAMES) {
        expect(table.getByRole("button", { name })).toBeDefined();
      }
    });

    context("그중 하나를 고른 경우", () => {
      it("상세에 전체 이름이 있다", async () => {
        const [, name = ""] = LONG_NAMES;
        const table = await openLong();
        await userEvent.click(table.getByRole("button", { name }));

        expect(await screen.findByRole("heading", { name })).toBeDefined();
      });
    });
  });

  it("기준 브랜치의 막힘은 하루와 7일 모두 맨 끝의 한 줄이고 고를 수 없다", async () => {
    for (const path of [WORKS, `${WORKS}?days=7`]) {
      cleanup();
      await openAt(path);
      const place = await basePlace();
      const last = (await findTable()).getAllByRole("button").at(-1);

      expect(place.closest("button")).toBeNull();
      expect(last && last.compareDocumentPosition(place)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(place.parentElement?.textContent).toContain("2");
    }
  });

  context("줄을 누른 경우", () => {
    it("지금 주소에 그 작업이 담기고 그 줄이 고른 것이 된다", async () => {
      await openAt(WORKS);
      await findTable();
      const opened = window.history.length;
      await userEvent.click(
        (await findTable()).getByRole("button", {
          name: new RegExp(`^${SEARCH_NAME}`),
        }),
      );

      await waitFor(() => {
        expect(searchValue("work")).toBe("work-search");
      });
      expect(window.history.length).toBe(opened);
      expect((await rowOf(SEARCH_NAME)).getAttribute("aria-selected")).toBe(
        "true",
      );
    });
  });
});

describe("[작업]의 상세", () => {
  const openWork = async (work: string, search = "") => {
    await openAt(`${WORKS}?work=${work}${search}`);
    const detail = await findDetail();
    await within(detail).findByRole("button", { name: "닫기" });

    return detail;
  };
  const linesOf = (detail: HTMLElement) =>
    within(detail).getAllByRole("listitem").map(plainText);

  context("한 훅에 세 번 이어 막힌 뒤 통과했고 머지한 작업인 경우", () => {
    it("이름과 수, 막힌 차례가 한 줄로 보인다", async () => {
      const detail = await openWork("work-list");
      const words = plainText(detail);

      expect(
        within(detail).getByRole("heading", { name: "목록에 거르기 더하기" }),
      ).toBeDefined();
      expect(words).toContain("shop-list");
      expect(words).toContain("12-0109:30–10:40");
      expect(words).toContain("앞날에서이어짐");
      expect(words).not.toContain("뒷날로이어짐");
      expect(words).toContain("머지함·1시간10분·지시2·행동12·커밋1");
      expect(words).toContain("훅막음3");
      expect(words).toContain("또막힘2번");
      const [line, ...rest] = linesOf(detail);
      expect(rest).toEqual([]);
      expect(line).toContain("09:42");
      expect(line).toContain("sample-guard");
      expect(line).toContain("Edit·3번·4분사이");
      expect(line).toMatch(/또막힘→또막힘→통과$/);
    });

    it("막힌 때를 누르면 그 날의 타임라인에서 그 행동이 열린다", async () => {
      const detail = await openWork("work-list");
      await userEvent.click(
        within(detail).getByRole("link", { name: /09:42/ }),
      );

      await waitFor(() => {
        expect(window.location.pathname).toBe(SHOP);
      });
      expect(searchValue("day")).toBe(LAST_DAY);
      expect(searchValue("action")).toBe("list-08");
      expect(
        await within(await findDetail()).findByRole("button", { name: "닫기" }),
      ).toBeDefined();
    });

    it("「타임라인에서 보기」를 누르면 그 작업이 골라진 타임라인이 열린다", async () => {
      const detail = await openWork("work-list");
      await userEvent.click(
        within(detail).getByRole("link", { name: "타임라인에서 보기" }),
      );

      await waitFor(() => {
        expect(window.location.pathname).toBe(SHOP);
      });
      expect(searchValue("day")).toBe(LAST_DAY);
      expect(searchValue("work")).toBe("work-list");
      expect(
        await screen.findByRole("button", {
          name: /^작업 고르기.*목록에 거르기 더하기/,
        }),
      ).toBeDefined();
    });
  });

  context("막힌 뒤 규칙 열여섯을 위반한 작업인 경우", () => {
    it("때의 차례로 섞고, 위반은 넷만 보이다가 누르면 다 보인다", async () => {
      const detail = await openWork("work-cart");
      expect(plainText(detail)).toContain("끝남추정");
      const [run = "", judged = ""] = linesOf(detail);
      expect(run).toMatch(/막힘→실패$/);
      expect(judged).toContain("11:20");
      expect(judged).toContain("규칙판정");
      expect(judged).toContain("판정한대상구현");
      expect(judged).toContain("위반16");
      expect(within(detail).getAllByText(/^sample-rule-/)).toHaveLength(4);

      await userEvent.click(
        within(detail).getByRole("button", { name: "12개 더" }),
      );
      expect(within(detail).getAllByText(/^sample-rule-/)).toHaveLength(16);
    });

    it("판정의 때를 누르면 그 때가 가운데인 타임라인이 열린다", async () => {
      const detail = await openWork("work-cart");
      await userEvent.click(
        within(detail).getByRole("link", { name: /11:20/ }),
      );

      await waitFor(() => {
        expect(window.location.pathname).toBe(SHOP);
      });
      expect(searchValue("at")).toBe(
        String(new Date("2026-12-01T11:20:00").getTime()),
      );
    });
  });

  context("밤에 일하고 자정 뒤에 끝난 작업을 7일에서 연 경우", () => {
    const openNightWork = async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          days: 7,
          works: samplePeriod.works.map((work) =>
            work.key === "work-cart"
              ? {
                  ...work,
                  startedAt: localIso("2026-11-30T23:50:00"),
                  endedAt: localIso("2026-12-01T08:00:00"),
                  calledDays: ["2026-11-30"],
                  runs: [],
                }
              : work,
          ),
        }),
      );

      return openWork("work-cart", "&days=7");
    };
    const addressOf = (link: HTMLElement) =>
      Object.fromEntries(
        new URL(link.getAttribute("href") ?? "", window.location.origin)
          .searchParams,
      );

    it("「타임라인에서 보기」는 끝난 날이 아니라 행동을 부른 날로 간다", async () => {
      const detail = await openNightWork();

      expect(
        addressOf(
          within(detail).getByRole("link", { name: "타임라인에서 보기" }),
        ),
      ).toEqual({ day: "2026-11-30", work: "work-cart" });
    });

    it("그 작업의 행동이 없는 날의 판정은 작업을 고르지 않고 그 때로 간다", async () => {
      const detail = await openNightWork();

      expect(
        addressOf(within(detail).getByRole("link", { name: /11:20/ })),
      ).toEqual({
        day: LAST_DAY,
        at: String(new Date("2026-12-01T11:20:00").getTime()),
      });
    });
  });

  context("끝을 다르게 맺은 막힘인 경우", () => {
    it("다른 장치에 막힌 것과 기록이 없는 것을 가른다", async () => {
      const [other, passed] = linesOf(await openWork("work-order"));
      expect(other).toMatch(/막힘→다른장치에막힘$/);
      expect(passed).toMatch(/막힘→통과$/);
      cleanup();

      expect(linesOf(await openWork("work-login"))).toEqual([
        expect.stringMatching(/막힘→기록없음$/),
      ]);
    });
  });

  context("기록이 시작되기 전에 끝난 작업인 경우", () => {
    it("수와 목록의 자리에 「기록 없음」을 보인다", async () => {
      server.use(periodHandlers.period(lateRecorded(1)));
      const words = plainText(await openWork("work-early"));

      expect(words).toContain("훅막음기록없음");
      expect(words).toContain("규칙위반기록없음");
      expect(words).not.toContain("막힘과위반없음");
    });
  });

  context("막히지 않았고 판정의 기록이 없는 작업인 경우", () => {
    it("위반이 없다고 말하지 않는다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          recordedFrom: { ...samplePeriod.recordedFrom, violations: null },
        }),
      );
      const detail = await openWork("work-notes");

      expect(plainText(detail)).not.toContain("막힘과위반없음");
      expect(within(detail).getByText("막힘 없음")).toBeDefined();
    });
  });

  context("막은 훅의 이름을 모르는 경우", () => {
    it("빈칸이 아니라 「훅 모름」으로 읽는다", async () => {
      server.use(
        periodHandlers.period({
          ...samplePeriod,
          works: samplePeriod.works.map((work) => ({
            ...work,
            runs: work.runs.map((run) => ({ ...run, hook: "" })),
          })),
        }),
      );

      expect(linesOf(await openWork("work-search"))).toEqual([
        expect.stringContaining("훅모름"),
      ]);
    });
  });

  context("막힘도 위반도 없고 아직 도는 작업인 경우", () => {
    it("없다고 쓰고 뒷날로 이어진다고 알린다", async () => {
      const words = plainText(await openWork("work-notes"));

      expect(words).toContain("도는중");
      expect(words).toContain("뒷날로이어짐");
      expect(words).toContain("막힘과위반없음");
    });
  });

  context("7일에서 연 경우", () => {
    it("막힌 때에 날도 쓴다", async () => {
      const [line] = linesOf(await openWork("work-list", "&days=7"));

      expect(line).toContain("12-0109:42");
    });
  });

  context("접힌 묶음의 작업이 적힌 7일의 주소인 경우", () => {
    it("그 묶음을 펴 두고, 닫으면 초점이 그 줄로 간다", async () => {
      const detail = await openWork("work-search", "&days=7");
      const row = await screen.findByRole("button", {
        name: /^찾기 칸 넓히기/,
      });
      const fold = (name: RegExp) =>
        screen.getByRole("button", { name }).getAttribute("aria-expanded");

      expect(fold(/^막혔지만 또 막히지 않음/)).toBe("true");
      expect(fold(/^막힘 없음/)).toBe("false");
      expect(row.closest("[role=row]")?.getAttribute("aria-selected")).toBe(
        "true",
      );

      await userEvent.click(
        within(detail).getByRole("button", { name: "닫기" }),
      );
      await waitFor(() => {
        expect(document.activeElement).toBe(row);
      });
    });
  });

  context("닫은 경우", () => {
    it("주소에서 빠지고 초점이 그 줄로 돌아간다", async () => {
      await openAt(WORKS);
      const row = await screen.findByRole("button", {
        name: /^장바구니 합계 고치기/,
      });
      await userEvent.click(row);
      const detail = await findDetail();
      await userEvent.click(
        await within(detail).findByRole("button", { name: "닫기" }),
      );

      await waitFor(() => {
        expect(searchValue("work")).toBeNull();
      });
      expect(screen.queryByRole("complementary", { name: "상세" })).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /^장바구니 합계 고치기/ }),
      );
    });
  });
});

describe("[작업]의 키", () => {
  const nameOf = (index: number) => samplePeriod.works[index]?.name ?? "";
  const findRow = (index: number) =>
    screen.findByRole("button", { name: new RegExp(`^${nameOf(index)}`) });
  const focusRow = async (index: number) => {
    const row = await findRow(index);
    act(() => row.focus());
  };
  const focusedName = () => document.activeElement?.textContent ?? "";

  context("상세가 닫혀 있는 경우", () => {
    it("화살표로 초점만 옮기고, 처음과 끝에서는 멈춘다", async () => {
      await openAt(WORKS);
      await focusRow(0);

      await userEvent.keyboard("{ArrowUp}");
      expect(focusedName()).toContain(nameOf(0));
      await userEvent.keyboard("{ArrowDown}");
      expect(focusedName()).toContain(nameOf(1));
      await userEvent.keyboard("{ArrowDown}".repeat(10));
      expect(focusedName()).toContain(nameOf(5));
      await userEvent.keyboard("{ArrowUp}");
      expect(focusedName()).toContain(nameOf(4));
      expect(searchValue("work")).toBeNull();
    });

    it("Enter로 열고 Esc로 닫으면 초점이 그 줄에 있다", async () => {
      await openAt(WORKS);
      await focusRow(1);
      await userEvent.keyboard("{Enter}");
      await findDetail();
      expect(searchValue("work")).toBe("work-cart");

      await userEvent.keyboard("{Escape}");
      await waitFor(() => {
        expect(searchValue("work")).toBeNull();
      });
      expect(focusedName()).toContain(nameOf(1));
    });
  });

  context("상세가 열려 있는 경우", () => {
    it("화살표를 따라 상세도 바뀌고 지금 주소를 간다", async () => {
      await openAt(`${WORKS}?work=work-list`);
      await findDetail();
      await focusRow(0);
      const opened = window.history.length;
      await userEvent.keyboard("{ArrowDown}");

      await waitFor(() => {
        expect(searchValue("work")).toBe("work-cart");
      });
      expect(window.history.length).toBe(opened);
      expect(focusedName()).toContain(nameOf(1));
      expect(
        await within(await findDetail()).findByRole("heading", {
          name: nameOf(1),
        }),
      ).toBeDefined();
    });
  });

  context("7일에서 접힌 묶음이 있는 경우", () => {
    it("접힌 줄은 건너뛰고, 펴면 그 줄로도 간다", async () => {
      await openAt(`${WORKS}?days=7`);
      await focusRow(1);
      await userEvent.keyboard("{ArrowDown}");
      expect(focusedName()).toContain(nameOf(1));

      await userEvent.click(
        screen.getByRole("button", { name: /^막혔지만 또 막히지 않음/ }),
      );
      await focusRow(1);
      await userEvent.keyboard("{ArrowDown}");
      expect(focusedName()).toContain(nameOf(2));
    });
  });

  it("키 조작 창에서 키와 읽는 법을 읽는다", async () => {
    await openAt(WORKS);
    await findRow(0);
    await press("키 조작 안내");
    const words = plainText(
      await screen.findByRole("dialog", { name: "키 조작" }),
    );

    expect(words).toContain(
      "어긋남:같은훅에이어서또막혔거나규칙을위반한작업이다",
    );
    expect(words).toContain("게이트의막음은아직세지않는다");
    expect(words).toContain("↑");
    expect(words).toContain("↓");
    expect(words).toContain("앞뒤막대로옮기기←→");
  });

  it("타임라인의 창에서도 게이트를 세지 않는다고 읽는다", async () => {
    await openAt(SHOP);
    await findFloor();
    await press("키 조작 안내");

    expect(
      plainText(await screen.findByRole("dialog", { name: "키 조작" })),
    ).toContain("게이트의막음은아직세지않는다");
  });
});
