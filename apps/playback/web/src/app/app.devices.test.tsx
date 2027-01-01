import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayHandlers, sampleProjects } from "@/entities/day/api/day.msw.ts";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { PeriodDays, RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import {
  HOOK_ROW,
  type Row,
  RULE_ROW,
  UNKNOWN_HOOK_ROW,
} from "@/shared/test/rule-samples.ts";
import {
  DAY_BEFORE,
  LAST_DAY,
  SHOP,
  WORKS,
  findScreen,
  openAt,
  plainText,
  prepareApp,
  press,
  searchValue,
  status,
  stubWidths,
  tabs,
} from "./test/open-app.tsx";

const HARNESS = "/devices";
const NEXT_DAY = "2026-12-02";
const DEVICES = "/p/sample-shop/devices";

const NO_JUDGMENTS = { none: "no-record" } as const;
const RULES: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: "2026-11-05T00:00:00.000Z", violations: null },
  nextCounts: [{ next: "success", blocked: 5 }],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
  rows: [
    HOOK_ROW,
    {
      ...HOOK_ROW,
      kind: "hook-outside",
      id: "",
      status: null,
      reason: null,
      group: null,
      drifted: null,
      blocked: { value: 2 },
      blockedAt: HOOK_ROW.blockedAt.slice(0, 2),
      byProject: [{ project: "sample-shop", blocked: 2 }],
    },
    RULE_ROW,
  ],
  judgments: { must: NO_JUDGMENTS, recommended: NO_JUDGMENTS },
  measured: {
    from: "2026-11-05T00:00:00.000Z",
    to: "2026-12-01T01:00:00.000Z",
    readAt: "2026-12-01T01:01:00.000Z",
  },
};

const DAYS = new Map<string | null, PeriodDays>([
  ["1", 1],
  ["7", 7],
  ["30", 30],
]);

prepareApp();

/** 상세를 닫은 창 1440의 본문이다. */
beforeEach(() => {
  stubWidths(1336);
});

describe("[장치]를 여는 주소와 화면의 틀", () => {
  let asked: Record<string, string>[];
  /** 마지막 날 없이 부르면 서버가 고르는 날이다. */
  let pickedDay: string;

  beforeEach(() => {
    // 답이 오래됐는지를 이 시계로 정한다. 멈추지 않으면 느린 컴퓨터에서 부름의 수가 달라진다.
    vi.useFakeTimers({ toFake: ["Date"] });
    asked = [];
    pickedDay = LAST_DAY;
    server.use(
      ruleHandlers.answeringList((query) => {
        asked.push(Object.fromEntries(query));

        return {
          ...RULES,
          project: query.get("project"),
          days: DAYS.get(query.get("days")) ?? null,
          lastDay: query.get("lastDay") ?? pickedDay,
        };
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const findDevices = () =>
    screen.findByRole("region", { name: "장치의 목록", busy: false });
  const projectLinks = () =>
    within(screen.getByRole("navigation", { name: "프로젝트" })).getAllByRole(
      "link",
    );
  const openTab = async (name: string) =>
    userEvent.click(
      within(await screen.findByRole("navigation", { name: "화면" })).getByRole(
        "link",
        { name },
      ),
    );
  const periodGroup = () => screen.findByRole("group", { name: "기간" });
  const pickedPeriod = async () =>
    within(await periodGroup())
      .getAllByRole("button", { pressed: true })
      .map(({ textContent }) => textContent);

  context("하네스의 주소를 연 경우", () => {
    it("모든 프로젝트의 마지막 행동이 있는 날로 끝나는 7일을 받고, 탭은 「장치」 하나다", async () => {
      await openAt(HARNESS);

      expect(await findScreen("Harness")).toBeDefined();
      expect(await findDevices()).toBeDefined();
      expect(tabs()).toEqual(["장치"]);
      expect(await pickedPeriod()).toEqual(["7일"]);
      expect(screen.getByText("11-25 – 12-01")).toBeDefined();
      expect(asked).toEqual([{ days: "7" }]);
    });

    it("옆 메뉴의 맨 위에 「Harness」가 있고 지금 자리로 읽힌다", async () => {
      await openAt(HARNESS);
      await findDevices();
      const [first, ...others] = projectLinks();

      expect(first?.getAttribute("aria-label")).toBe("Harness");
      expect(first?.textContent).toBe("H");
      expect(first?.getAttribute("href")).toBe(HARNESS);
      expect(first?.getAttribute("aria-current")).toBe("true");
      expect(
        others.filter((link) => link.hasAttribute("aria-current")),
      ).toEqual([]);
      expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
    });
  });

  context("프로젝트의 주소를 연 경우", () => {
    it("그 프로젝트의 7일을 받고, 프로젝트의 탭 셋이 있다", async () => {
      await openAt(DEVICES);

      expect(await findScreen("sample-shop")).toBeDefined();
      expect(await findDevices()).toBeDefined();
      expect(tabs()).toEqual(["타임라인", "작업", "장치"]);
      expect(asked).toEqual([{ days: "7", project: "sample-shop" }]);
    });
  });

  context("마지막 행동이 오늘이 아닌 프로젝트를 처음 연 경우", () => {
    it("목록을 한 번만 부르고, 그 프로젝트의 마지막 날로 끝나는 기간을 보인다", async () => {
      pickedDay = "2026-11-28";
      await openAt("/p/sample-notes/devices");
      await findDevices();

      expect(screen.getByText("11-22 – 11-28")).toBeDefined();
      expect(asked).toEqual([{ days: "7", project: "sample-notes" }]);
    });
  });

  context("프로젝트의 목록이 아직 오지 않은 경우", () => {
    it.each([
      ["날이 없는 주소", DEVICES, { days: "7", project: "sample-shop" }],
      [
        "날이 적힌 주소",
        `${DEVICES}?day=${DAY_BEFORE}`,
        { days: "7", lastDay: DAY_BEFORE, project: "sample-shop" },
      ],
    ])(
      "장치의 목록을 먼저 부르고, 온 뒤에 또 부르지 않는다: %s",
      async (_, address, query) => {
        const projects = Promise.withResolvers<void>();
        server.use(dayHandlers.heldProjects(projects.promise, sampleProjects));
        await openAt(address);
        await waitFor(() => {
          expect(asked).toEqual([query]);
        });

        projects.resolve();
        await findDevices();
        expect(asked).toEqual([query]);
      },
    );
  });

  const passFreshTime = () => {
    vi.setSystemTime(Date.now() + 2000);
  };

  context("장치의 목록이 프로젝트의 목록보다 1초 넘게 먼저 온 경우", () => {
    it.each([
      ["날이 없는 주소", HARNESS, { days: "7" }],
      [
        "날이 적힌 주소",
        `${HARNESS}?day=${DAY_BEFORE}`,
        { days: "7", lastDay: DAY_BEFORE },
      ],
    ])("장치의 목록을 또 부르지 않는다: %s", async (_, address, query) => {
      const projects = Promise.withResolvers<void>();
      server.use(dayHandlers.heldProjects(projects.promise, sampleProjects));
      await openAt(address);
      await waitFor(() => {
        expect(asked).toEqual([query]);
      });
      // 답이 캐시에 든 뒤에 시계를 옮긴다.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
      passFreshTime();

      projects.resolve();
      await findDevices();
      expect(asked).toEqual([query]);
    });
  });

  context("앞 기간에 갔다가 뒤 기간으로 돌아온 경우", () => {
    it("받아 둔 표를 바로 보인다", async () => {
      await openAt(HARNESS);
      await findDevices();
      await press("앞 기간");
      await waitFor(() => {
        expect(asked).toHaveLength(2);
      });
      await findDevices();
      server.use(
        ruleHandlers.heldList(Promise.withResolvers<void>().promise, RULES),
      );

      await press("뒤 기간");
      expect(await findDevices()).toBeDefined();
      expect(screen.getByText("11-25 – 12-01")).toBeDefined();
    });
  });

  context("보는 동안 다음 날의 행동이 생긴 뒤 기간의 길이를 바꾼 경우", () => {
    it("연 날로 끝나는 목록을 한 번만 부른다", async () => {
      await openAt(HARNESS);
      await findDevices();
      pickedDay = NEXT_DAY;
      await userEvent.click(
        within(await periodGroup()).getByRole("button", { name: "30일" }),
      );
      await waitFor(() => {
        expect(searchValue("days")).toBe("30");
      });
      await findDevices();

      expect(asked).toEqual([{ days: "7" }, { days: "30", lastDay: LAST_DAY }]);
    });
  });

  context("다른 탭에 갔다가 돌아온 경우", () => {
    it("앞의 표를 바로 보이고 목록을 다시 한 번 부른다", async () => {
      await openAt(DEVICES);
      await findDevices();
      await openTab("작업");
      await waitFor(() => {
        expect(window.location.pathname).toBe(WORKS);
      });
      passFreshTime();

      await openTab("장치");
      expect(await findDevices()).toBeDefined();
      await waitFor(() => {
        expect(asked).toHaveLength(2);
      });
    });
  });

  context("날이 바뀐 뒤 옆 메뉴로 프로젝트를 오간 경우", () => {
    it("돌아올 때마다 보이는 기간의 목록을 다시 받는다", async () => {
      const visit = async (name: string) => {
        passFreshTime();
        await userEvent.click(screen.getByRole("link", { name }));
        await findScreen(name);
        await findDevices();
      };
      await openAt(DEVICES);
      await findDevices();
      await visit("Harness");
      server.use(
        dayHandlers.projects({
          ...sampleProjects,
          projects: sampleProjects.projects.map((row) =>
            row.key === "sample-shop" ? { ...row, lastDay: NEXT_DAY } : row,
          ),
        }),
      );
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await visit("sample-shop");
      expect(await screen.findByText("11-26 – 12-02")).toBeDefined();
      await visit("Harness");
      const before = asked.length;

      await visit("sample-shop");
      await waitFor(() => {
        expect(asked.slice(before)).toEqual([
          { days: "7", lastDay: NEXT_DAY, project: "sample-shop" },
        ]);
      });
    });
  });

  context("보는 동안 다음 날의 행동이 생겨 목록을 다시 받은 경우", () => {
    it("처음 연 날을 적어 한 번만 부르고, 그동안 앞의 표를 그대로 둔다", async () => {
      await openAt(HARNESS);
      const table = within(await findDevices()).getByRole("table");
      server.use(
        ruleHandlers.answeringList((query) => {
          asked.push(Object.fromEntries(query));

          return {
            ...RULES,
            lastDay: query.get("lastDay") ?? NEXT_DAY,
            rows: [{ ...HOOK_ROW, id: "later-hook" }],
          };
        }),
      );
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });

      expect(
        await screen.findByRole("rowheader", { name: /later-hook/ }),
      ).toBeDefined();
      expect(table.isConnected).toBe(true);
      expect(asked).toEqual([{ days: "7" }, { days: "7", lastDay: LAST_DAY }]);
      expect(screen.getByText("11-25 – 12-01")).toBeDefined();
    });
  });

  context("옆 메뉴에서 하네스와 프로젝트를 오간 경우", () => {
    it("누른 곳의 [장치]가 열리고, 뒤로 가면 돌아온다", async () => {
      await openAt(DEVICES);
      await findDevices();
      await userEvent.click(screen.getByRole("link", { name: "Harness" }));
      expect(await findScreen("Harness")).toBeDefined();
      expect(window.location.pathname).toBe(HARNESS);

      await userEvent.click(screen.getByRole("link", { name: "sample-notes" }));
      expect(await findScreen("sample-notes")).toBeDefined();
      expect(window.location.pathname).toBe("/p/sample-notes/devices");

      act(() => window.history.back());
      expect(await findScreen("Harness")).toBeDefined();
    });
  });

  context("타임라인에서 「Harness」를 누른 경우", () => {
    it("하네스의 [장치]가 열린다", async () => {
      await openAt(SHOP);
      await findScreen("sample-shop");
      await userEvent.click(screen.getByRole("link", { name: "Harness" }));

      expect(await findDevices()).toBeDefined();
      expect(window.location.pathname).toBe(HARNESS);
    });
  });

  context("앞날을 연 타임라인에서 [장치]로, 다시 [작업]으로 간 경우", () => {
    it("세 화면이 같은 날을 이어받는다", async () => {
      await openAt(`${SHOP}?day=${DAY_BEFORE}`);
      await findScreen("sample-shop");
      await openTab("장치");
      await findDevices();
      expect(window.location.pathname).toBe(DEVICES);
      expect(searchValue("day")).toBe(DAY_BEFORE);
      expect(asked.at(-1)?.lastDay).toBe(DAY_BEFORE);

      await openTab("작업");
      await waitFor(() => {
        expect(window.location.pathname).toBe(WORKS);
      });
      expect(searchValue("day")).toBe(DAY_BEFORE);
    });
  });

  context("기간의 길이를 바꾸고 앞으로 간 경우", () => {
    it("길이는 지금 주소를 갈고, 앞으로 가기는 새 주소로 쌓는다", async () => {
      await openAt(DEVICES);
      await findDevices();
      const opened = window.history.length;
      await userEvent.click(
        within(await periodGroup()).getByRole("button", { name: "30일" }),
      );
      await waitFor(() => {
        expect(searchValue("days")).toBe("30");
      });
      expect(window.history.length).toBe(opened);
      await findDevices();

      await press("앞 기간");
      await waitFor(() => {
        expect(searchValue("day")).toBe("2026-11-01");
      });
      expect(window.history.length).toBe(opened + 1);
      await waitFor(() => {
        expect(asked.at(-1)).toEqual({
          days: "30",
          lastDay: "2026-11-01",
          project: "sample-shop",
        });
      });
    });
  });

  context("꼴이 틀린 기간과 날이 적힌 주소인 경우", () => {
    it("버리고 마지막 날의 7일을 연다", async () => {
      await openAt(`${HARNESS}?days=3&day=12-01`);
      await findDevices();

      expect(asked).toEqual([{ days: "7" }]);
    });
  });

  context("기록에 없는 프로젝트의 주소인 경우", () => {
    it("가장 늦게까지 일한 프로젝트의 [장치]를 열고 알린다", async () => {
      await openAt("/p/no-such/devices");

      expect(await findScreen("sample-shop")).toBeDefined();
      expect(window.location.pathname).toBe(DEVICES);
      expect(
        await screen.findByText("주소의 프로젝트를 기록에서 찾지 못했다"),
      ).toBeDefined();
    });
  });

  context("기록에 없는 훅이 적힌 주소인 경우", () => {
    it("주소에서 빼고 알리며, 표는 보인다", async () => {
      await openAt(`${DEVICES}?hook=no-such-hook`);

      expect(
        await screen.findByText("주소의 훅을 기록에서 찾지 못했다"),
      ).toBeDefined();
      expect(searchValue("hook")).toBeNull();
      expect(await findDevices()).toBeDefined();
    });
  });

  context("기록에 있는 줄이 적힌 주소인 경우", () => {
    it.each(["sample-hook", "~outside"])(
      "그대로 두고 알리지 않는다: %s",
      async (hook) => {
        await openAt(`${DEVICES}?hook=${hook}`);
        await findDevices();

        expect(searchValue("hook")).toBe(hook);
        expect(screen.queryByText(/기록에서 찾지 못했다/)).toBeNull();
      },
    );
  });

  describe("종류 고르기", () => {
    const findKind = (name: RegExp) =>
      screen.findByRole<HTMLInputElement>("radio", { name });
    const HOOK_KIND = /훅 막음/;
    const RULE_KIND = /규칙 위반/;
    const pickRules = async () => userEvent.click(await findKind(RULE_KIND));
    const serve = (over: Partial<RulesResponse>) =>
      server.use(ruleHandlers.list({ ...RULES, ...over }));
    const rule = (id: string, violated: number): Row => ({
      ...RULE_ROW,
      id,
      judgments: { violated, kept: 5, notApplicable: 0, unknown: 0 },
    });

    it("처음에는 훅이 골라져 있고, 게이트는 고를 수 없다고 적는다", async () => {
      await openAt(HARNESS);
      const devices = await findDevices();

      expect((await findKind(HOOK_KIND)).checked).toBe(true);
      expect((await findKind(RULE_KIND)).checked).toBe(false);
      expect(
        screen.queryByRole("radiogroup", { name: "종류" }) ??
          screen.queryByRole("group", { name: "종류" }),
      ).not.toBeNull();
      expect(plainText(devices)).toContain("훅막음5");
      expect(
        within(devices).getByText("게이트 막음은 아직 이 화면에서 볼 수 없다"),
      ).toBeDefined();
      expect(screen.queryByRole("radio", { name: /게이트 막음/ })).toBeNull();
      expect(screen.queryByText(/규칙 위반은 아직/)).toBeNull();
    });

    context("「규칙 위반」을 고른 경우", () => {
      it("지금 주소를 갈아 종류를 담고, 그 주소를 다시 열어도 그 종류다", async () => {
        await openAt(`${HARNESS}?days=30&day=${DAY_BEFORE}`);
        await findDevices();
        const opened = window.history.length;
        await pickRules();
        await waitFor(() => {
          expect(searchValue("kind")).toBe("rule");
        });
        expect(window.history.length).toBe(opened);
        expect(searchValue("days")).toBe("30");
        expect(searchValue("day")).toBe(DAY_BEFORE);

        const address = `${window.location.pathname}${window.location.search}`;
        cleanup();
        await openAt(address);
        await findDevices();
        expect((await findKind(RULE_KIND)).checked).toBe(true);
      });
    });

    context("화살표로 옮긴 경우", () => {
      it("그 종류가 골라진다", async () => {
        await openAt(HARNESS);
        await findDevices();
        const hooks = await findKind(HOOK_KIND);
        act(() => hooks.focus());
        await userEvent.keyboard("{ArrowDown}");

        await waitFor(() => {
          expect(searchValue("kind")).toBe("rule");
        });
        expect((await findKind(RULE_KIND)).checked).toBe(true);
      });
    });

    context("규칙을 고른 채 앞 기간으로 간 경우", () => {
      it("새 주소로 쌓고, 고른 종류는 그대로다", async () => {
        await openAt(`${HARNESS}?kind=rule`);
        await findDevices();
        const opened = window.history.length;
        await press("앞 기간");

        await waitFor(() => {
          expect(searchValue("day")).toBe("2026-11-24");
        });
        expect(window.history.length).toBe(opened + 1);
        expect(searchValue("kind")).toBe("rule");
        await findDevices();
        expect((await findKind(RULE_KIND)).checked).toBe(true);
      });
    });

    context("훅의 상세를 열고 차례를 바꾼 채 종류를 바꾼 경우", () => {
      it("상세가 닫히고 그 종류의 것만 주소에서 빠진다", async () => {
        await openAt(
          `${DEVICES}?days=30&hook=sample-hook&scene=sample-call&sort=blocked&dir=asc`,
        );
        expect(
          await screen.findByRole("complementary", { name: "상세" }),
        ).toBeDefined();
        await pickRules();

        await waitFor(() => {
          expect(
            screen.queryByRole("complementary", { name: "상세" }),
          ).toBeNull();
        });
        expect(
          ["hook", "scene", "rule", "sort", "dir"].map(searchValue),
        ).toEqual([null, null, null, null, null]);
        expect(searchValue("days")).toBe("30");
        expect(searchValue("kind")).toBe("rule");
      });
    });

    context("규칙에서 훅으로 돌아온 경우", () => {
      it("종류가 주소에서 빠지고 훅의 표가 보인다", async () => {
        await openAt(`${HARNESS}?kind=rule`);
        await findDevices();
        expect(screen.queryByRole("table", { name: "훅" })).toBeNull();
        await userEvent.click(await findKind(HOOK_KIND));

        expect(await screen.findByRole("table", { name: "훅" })).toBeDefined();
        expect(searchValue("kind")).toBeNull();
      });
    });

    context("규칙을 골랐는데 주소에 훅과 장면이 적힌 경우", () => {
      it("훅의 상세를 열지 않고, 못 찾았다고 알리지도 않는다", async () => {
        await openAt(`${HARNESS}?kind=rule&hook=no-such-hook&scene=gone`);
        await findDevices();

        expect(
          screen.queryByRole("complementary", { name: "상세" }),
        ).toBeNull();
        expect(screen.queryByText(/기록에서 찾지 못했다/)).toBeNull();
      });
    });

    context("주소에 모르는 종류가 적힌 경우", () => {
      it("훅이 골라져 있다", async () => {
        await openAt(`${HARNESS}?kind=gate`);
        await findDevices();

        expect((await findKind(HOOK_KIND)).checked).toBe(true);
      });
    });

    context("규칙의 줄이 여럿인 경우", () => {
      it("줄마다의 위반을 더한 수를 보인다", async () => {
        serve({
          recordedFrom: {
            blocks: RULES.recordedFrom.blocks,
            violations: "2026-11-05T00:00:00.000Z",
          },
          rows: [HOOK_ROW, rule("rule-a", 1_200), rule("rule-b", 7), RULE_ROW],
        });
        await openAt(HARNESS);

        expect(plainText(await findDevices())).toContain("규칙위반1,207");
      });
    });

    context("판정 기록이 없거나 기간 뒤에 시작한 경우", () => {
      it.each([null, "2026-12-05T03:00:00.000Z"])(
        "0이 아니라 「기록 없음」이라고 적는다: %s",
        async (violations) => {
          serve({
            recordedFrom: { blocks: RULES.recordedFrom.blocks, violations },
            rows: [
              HOOK_ROW,
              {
                ...RULE_ROW,
                judgments: NO_JUDGMENTS,
                group: "not-judged",
                drifted: NO_JUDGMENTS,
                judgedAt: [],
              },
            ],
          });
          await openAt(HARNESS);

          expect(plainText(await findDevices())).toContain("규칙위반기록없음");
        },
      );
    });

    context("판정은 있고 위반이 없는 경우", () => {
      it("센 0을 보인다", async () => {
        serve({
          recordedFrom: {
            blocks: RULES.recordedFrom.blocks,
            violations: "2026-11-05T00:00:00.000Z",
          },
          rows: [HOOK_ROW, RULE_ROW],
        });
        await openAt(HARNESS);

        expect(plainText(await findDevices())).toContain("규칙위반0");
      });
    });

    context("판정 기록은 시작했고 이 기간에는 판정이 없는 경우", () => {
      it("「기록 없음」이 아니라 0을 보인다", async () => {
        serve({
          recordedFrom: {
            blocks: RULES.recordedFrom.blocks,
            violations: "2026-11-05T00:00:00.000Z",
          },
          rows: [
            HOOK_ROW,
            {
              ...RULE_ROW,
              judgments: NO_JUDGMENTS,
              group: "not-judged",
              drifted: NO_JUDGMENTS,
              judgedAt: [],
            },
          ],
        });
        await openAt(HARNESS);

        expect(plainText(await findDevices())).toContain("규칙위반0");
      });
    });

    context("목록에 없는 훅이 있는 경우", () => {
      it("훅을 골랐을 때만 보인다", async () => {
        server.use(
          ruleHandlers.list({
            ...RULES,
            offListHooks: [{ name: "gone-hook", lines: 2, inTable: false }],
          }),
        );
        await openAt(HARNESS);
        expect(await screen.findByText("목록에 넣지 않은 훅")).toBeDefined();
        await pickRules();

        await waitFor(() => {
          expect(screen.queryByText("목록에 넣지 않은 훅")).toBeNull();
        });
      });
    });
  });

  context("서버가 늘 읽는 중이라고 답하는 경우", () => {
    it("목록을 처음 받는 동안에만 「읽는 중」 띠가 있다", async () => {
      const list = Promise.withResolvers<void>();
      let statusAsks = 0;
      server.use(
        ruleHandlers.changingStatus(() => {
          statusAsks += 1;

          return { ...status, reading: true };
        }),
        ruleHandlers.heldList(list.promise, RULES),
      );
      await openAt(HARNESS);
      expect(await screen.findByText(/^읽는 중/)).toBeDefined();

      list.resolve();
      await findDevices();
      expect(screen.queryByText(/^읽는 중/)).toBeNull();

      const again = Promise.withResolvers<void>();
      server.use(ruleHandlers.heldList(again.promise, RULES));
      const asksBefore = statusAsks;
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await waitFor(() => {
        expect(statusAsks).toBeGreaterThan(asksBefore);
      });
      expect(screen.queryByText(/^읽는 중/)).toBeNull();
      expect(await findDevices()).toBeDefined();
      again.resolve();
    });
  });

  context("목록을 받지 못한 경우", () => {
    it("까닭을 보이고, 다시 시도하면 목록을 보인다", async () => {
      server.use(ruleHandlers.failedList());
      await openAt(HARNESS);

      expect(
        await screen.findByText("장치의 목록을 받지 못했다"),
      ).toBeDefined();
      expect(screen.getByText("서버가 기록을 읽지 못했다.")).toBeDefined();
      await press("다시 시도");
      expect(await findDevices()).toBeDefined();
    });
  });

  context("서버가 화면이 모르는 꼴로 답한 경우", () => {
    it("판이 다르다는 까닭과 할 일을 보이고, 받은 값을 콘솔에 쓰지 않는다", async () => {
      const spies = (["log", "info", "warn", "error", "debug"] as const).map(
        (level) => vi.spyOn(console, level).mockImplementation(() => {}),
      );
      server.use(ruleHandlers.oddList({ rows: [{ id: "sample-odd-value" }] }));
      await openAt(HARNESS);

      expect(
        await screen.findByText(/서버와 화면의 판이 다르다/),
      ).toBeDefined();
      expect(screen.getByText(/서버를 다시 켠/)).toBeDefined();
      const written = spies
        .flatMap(({ mock }): unknown[] => mock.calls.flat())
        .map((value) =>
          value instanceof Error
            ? `${value.message} ${JSON.stringify(value)} ${String(value.cause)}`
            : JSON.stringify(value),
        )
        .join("\n");
      expect(written).not.toContain("sample-odd-value");
    });
  });

  context("기록이 바뀌었다는 알림이 온 경우", () => {
    const change = (projects: string[]) => {
      const [source] = FakeEventSource.live;
      if (!source) throw new Error("알림을 듣지 않는다");
      act(() => {
        source.connect();
        source.send(JSON.stringify({ projects }));
      });
    };

    it("하네스는 어느 프로젝트의 알림에나 목록을 다시 받는다", async () => {
      await openAt(HARNESS);
      await findDevices();
      change(["sample-notes"]);

      await waitFor(() => {
        expect(asked).toHaveLength(2);
      });
    });

    it("프로젝트는 자기 알림에만 다시 받는다", async () => {
      await openAt(DEVICES);
      await findDevices();
      change(["sample-notes"]);
      change(["sample-shop"]);

      await waitFor(() => {
        expect(asked).toHaveLength(2);
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
      expect(asked).toHaveLength(2);
    });
  });
});

describe("[장치]의 훅이 막은 때", () => {
  const OPENED = `${HARNESS}?hook=${HOOK_ROW.id}`;
  const iso = (text: string) => new Date(text).toISOString();
  const rowWith = (blockedAt: string[]) => ({
    ...HOOK_ROW,
    blocked: { value: blockedAt.length },
    blockedAt: blockedAt.map(iso),
  });
  const serve = (over: Partial<RulesResponse>) =>
    server.use(ruleHandlers.answeringList(() => ({ ...RULES, ...over })));
  const findPlot = () => screen.findByRole("slider", { name: "훅이 막은 때" });
  const readAt = async (keys: string) => {
    const plot = await findPlot();
    act(() => plot.focus());
    await userEvent.keyboard(keys);

    return plot.getAttribute("aria-valuetext");
  };
  context("훅 둘이 같은 시간에 막은 7일인 경우", () => {
    beforeEach(() => {
      serve({
        recordedFrom: { blocks: iso("2026-11-01T00:00:00"), violations: null },
        rows: [
          rowWith(["2026-11-25T00:10:00", "2026-11-25T01:05:00"]),
          {
            ...rowWith(["2026-11-25T00:50:00"]),
            kind: "hook-outside",
            id: "",
          },
        ],
      });
    });

    it("한 시간에 막대 하나이고, 모든 훅 줄의 막음을 더해 읽는다", async () => {
      await openAt(HARNESS);

      expect(await readAt("{Home}")).toBe("11-25 00:00 – 01:00 훅 막음 2");
      expect(await readAt("{ArrowRight}")).toBe(
        "11-25 01:00 – 02:00 훅 막음 1",
      );
      expect(screen.getByText("한 시간에 막대 하나")).toBeDefined();
      expect(plainText(await screen.findByRole("tooltip"))).toContain(
        "11-2501:00–02:00",
      );
    });

    it("가장 많은 막대 위에만 그 수를 적는다", async () => {
      await openAt(HARNESS);
      const plot = await findPlot();

      expect(within(plot).getByText("2")).toBeDefined();
      expect(within(plot).queryByText("1")).toBeNull();
    });

    it.each([
      ["상세를 닫은 창 1440", 1336, HARNESS, "한 시간에 막대 하나"],
      ["상세를 닫은 창 1280", 1176, HARNESS, "두 시간에 막대 하나"],
      ["상세를 연 창 1280", 776, OPENED, "두 시간에 막대 하나"],
      ["상세를 연 창 1100", 596, OPENED, "네 시간에 막대 하나"],
      ["창 720", 632, HARNESS, "두 시간에 막대 하나"],
    ])(
      "%s의 본문 %dpx에서는 막대가 이웃과 떨어지는 가장 짧은 길이로 묶는다",
      async (_, width, address, words) => {
        stubWidths(width);
        await openAt(address);

        await findPlot();
        expect(screen.getByText(words)).toBeDefined();
      },
    );

    it("묶은 막대는 그 시간의 막음을 모두 더해 읽는다", async () => {
      stubWidths(596);
      await openAt(OPENED);

      expect(await readAt("{Home}")).toBe("11-25 00:00 – 04:00 훅 막음 3");
    });
  });

  context("막음이 막대의 경계에 걸친 7일인 경우", () => {
    it.each([
      ["한 시간", 1336, HARNESS],
      ["두 시간", 1176, HARNESS],
      ["네 시간", 596, OPENED],
    ])(
      "%s에 막대 하나여도 모든 막대의 합은 막음의 수와 같다",
      async (words, width, address) => {
        serve({
          recordedFrom: {
            blocks: iso("2026-11-01T00:00:00"),
            violations: null,
          },
          rows: [
            rowWith([
              "2026-11-25T00:00:00",
              "2026-11-25T01:59:59",
              "2026-11-25T02:00:00",
              "2026-11-27T03:59:59",
              "2026-11-27T04:00:00",
              "2026-11-29T23:59:59",
              "2026-11-30T00:00:00",
            ]),
          ],
        });
        stubWidths(width);
        await openAt(address);

        const plot = await findPlot();
        expect(screen.getByText(`${words}에 막대 하나`)).toBeDefined();
        let sum = 0;
        await readAt("{Home}");
        for (
          let at = 0;
          at <= Number(plot.getAttribute("aria-valuemax"));
          at += 1
        ) {
          expect(plot.getAttribute("aria-valuenow")).toBe(String(at));
          sum += Number(
            /훅 막음 (\d+)$/.exec(
              plot.getAttribute("aria-valuetext") ?? "",
            )?.[1],
          );
          fireEvent.keyDown(plot, { key: "ArrowRight" });
        }
        expect(sum).toBe(7);
      },
    );
  });

  context("세션 기록에서 센 막음이 막음 기록의 시작보다 앞인 경우", () => {
    it.each([
      ["막음 기록이 뒤에 시작함", iso("2026-11-28T00:00:00")],
      ["막음 기록이 없음", null],
    ])(
      "그 막음은 막대로 보이고, 막음을 모르는 칸은 「기록 없음」이다: %s",
      async (_, blocks) => {
        serve({
          recordedFrom: { blocks, violations: null },
          rows: [
            {
              ...rowWith(["2026-11-25T00:10:00", "2026-11-25T00:50:00"]),
              kind: "hook-outside",
              id: "",
            },
          ],
        });
        await openAt(HARNESS);

        expect(await readAt("{Home}")).toBe("11-25 00:00 – 01:00 훅 막음 2");
        expect(await readAt("{ArrowRight}")).toBe(
          "11-25 01:00 – 02:00 기록 없음",
        );
      },
    );
  });

  context("고른 기간에 막음이 없는 경우", () => {
    it("막대 위에 0을 적지 않는다", async () => {
      serve({
        recordedFrom: { blocks: iso("2026-11-01T00:00:00"), violations: null },
        rows: [rowWith([])],
      });
      await openAt(HARNESS);

      expect(within(await findPlot()).queryByText("0")).toBeNull();
    });
  });

  context("하루를 고른 경우", () => {
    it("좁은 본문에서도 한 시간에 막대 하나다", async () => {
      stubWidths(596);
      serve({
        days: 1,
        rows: [rowWith(["2026-12-01T03:20:00"])],
        measured: { ...RULES.measured, readAt: iso("2026-12-01T10:00:00") },
      });
      await openAt(`${HARNESS}?days=1`);

      expect(await readAt(`{Home}${"{ArrowRight}".repeat(3)}`)).toBe(
        "03:00 – 04:00 훅 막음 1",
      );
      expect(screen.getByText("한 시간에 막대 하나")).toBeDefined();
    });
  });

  context(
    "막음 기록이 열흘 전에 시작했고 닷새 전에는 막음이 없는 30일인 경우",
    () => {
      it("기록 앞의 날은 「기록 없음」이고 막음이 없는 날은 0이다", async () => {
        serve({
          days: 30,
          recordedFrom: {
            blocks: iso("2026-11-21T00:00:00"),
            violations: null,
          },
          rows: [rowWith(["2026-11-30T09:00:00"])],
        });
        await openAt(`${HARNESS}?days=30`);

        expect(await readAt("{End}{ArrowLeft}")).toBe("11-30 훅 막음 1");
        expect(await readAt(`{End}${"{ArrowLeft}".repeat(5)}`)).toBe(
          "11-26 훅 막음 0",
        );
        expect(await readAt(`{End}${"{ArrowLeft}".repeat(11)}`)).toBe(
          "11-20 기록 없음",
        );
        expect(screen.getByText("하루에 막대 하나")).toBeDefined();
      });
    },
  );

  context("목록을 기다리는 경우", () => {
    it("막대 하나의 길이와 바로 다음 차례의 이름이 먼저 보인다", async () => {
      server.use(ruleHandlers.heldList(new Promise(() => {}), RULES));
      await openAt(HARNESS);

      const waiting = await screen.findByRole("region", {
        name: "장치의 목록",
        busy: true,
      });
      expect(within(waiting).getByText("한 시간에 막대 하나")).toBeDefined();
      expect(within(waiting).getByText("바로 다음 차례")).toBeDefined();
    });
  });
});

describe("[장치]의 규칙 카드", () => {
  const PICKED = `${HARNESS}?kind=rule`;
  const iso = (text: string) => new Date(text).toISOString();
  const serve = (over: Partial<RulesResponse>) =>
    server.use(
      ruleHandlers.answeringList(() => ({
        ...RULES,
        recordedFrom: {
          blocks: iso("2026-11-01T00:00:00"),
          violations: iso("2026-11-01T00:00:00"),
        },
        ...over,
      })),
    );
  const ruleWith = (
    id: string,
    violatedAt: string[],
    keptAt: string[] = [],
  ): Row => ({
    ...RULE_ROW,
    id,
    group: violatedAt.length > 0 ? "violated" : "kept",
    judgments: {
      violated: violatedAt.length,
      kept: keptAt.length,
      notApplicable: 0,
      unknown: 0,
    },
    violatedAt: violatedAt.map(iso).toSorted(),
    judgedAt: [...violatedAt, ...keptAt].map(iso).toSorted(),
  });

  describe("규칙을 위반한 때", () => {
    const TITLE = "규칙을 위반한 때";
    const findPlot = () => screen.findByRole("slider", { name: TITLE });
    const readAt = async (keys: string) => {
      const plot = await findPlot();
      act(() => plot.focus());
      await userEvent.keyboard(keys);

      return plot.getAttribute("aria-valuetext");
    };

    context("규칙 둘이 같은 시간에 어긋나고 훅도 막은 경우", () => {
      beforeEach(() => {
        serve({
          rows: [
            { ...HOOK_ROW, blockedAt: [iso("2026-11-25T00:20:00")] },
            ruleWith(
              "rule-a",
              ["2026-11-25T00:10:00"],
              ["2026-11-25T00:30:00", "2026-11-25T01:30:00"],
            ),
            ruleWith("rule-b", ["2026-11-25T00:50:00"]),
          ],
        });
      });

      it("규칙의 위반과 판정만 칸마다 더해 읽는다", async () => {
        await openAt(PICKED);

        expect(await readAt("{Home}")).toBe(
          "11-25 00:00 – 01:00 규칙 위반 2 · 판정 3",
        );
        expect(await readAt("{ArrowRight}")).toBe(
          "11-25 01:00 – 02:00 규칙 위반 0 · 판정 1",
        );
        expect(await readAt("{ArrowRight}")).toBe(
          "11-25 02:00 – 03:00 규칙 위반 0 · 판정 0",
        );
      });

      it("가장 많은 막대 위에만 그 수를 적고, 막대 하나의 길이를 알린다", async () => {
        await openAt(PICKED);

        expect(within(await findPlot()).getByText("2")).toBeDefined();
        expect(screen.getByText("한 시간에 막대 하나")).toBeDefined();
      });
    });

    context("훅을 고른 경우", () => {
      it("훅의 그래프만 있다", async () => {
        serve({});
        await openAt(HARNESS);

        expect(
          await screen.findByRole("slider", { name: "훅이 막은 때" }),
        ).toBeDefined();
        expect(screen.queryByRole("slider", { name: TITLE })).toBeNull();
        expect(screen.queryByText("판정된 규칙")).toBeNull();
      });
    });

    context("위반이 막대의 경계에 걸친 7일인 경우", () => {
      it.each([
        ["한 시간", 1336],
        ["두 시간", 1176],
      ])(
        "%s에 막대 하나여도 모든 막대의 합은 「규칙 위반」의 수와 같다",
        async (words, width) => {
          serve({
            rows: [
              ruleWith("rule-a", [
                "2026-11-25T00:00:00",
                "2026-11-25T01:59:59",
                "2026-11-25T02:00:00",
              ]),
              ruleWith("rule-b", [
                "2026-11-29T23:59:59",
                "2026-11-30T00:00:00",
              ]),
            ],
          });
          stubWidths(width);
          await openAt(PICKED);

          const plot = await findPlot();
          expect(screen.getByText(`${words}에 막대 하나`)).toBeDefined();
          let sum = 0;
          await readAt("{Home}");
          for (
            let at = 0;
            at <= Number(plot.getAttribute("aria-valuemax"));
            at += 1
          ) {
            expect(plot.getAttribute("aria-valuenow")).toBe(String(at));
            sum += Number(
              /규칙 위반 (\d+)/.exec(
                plot.getAttribute("aria-valuetext") ?? "",
              )?.[1],
            );
            await userEvent.keyboard("{ArrowRight}");
          }
          expect(sum).toBe(5);
          expect(
            plainText(await screen.findByRole("radiogroup", { name: "종류" })),
          ).toContain("규칙위반5");
        },
      );
    });

    context("판정 기록이 기간의 가운데에서 시작한 경우", () => {
      it("그 앞은 「기록 없음」이고 그 뒤는 0이다", async () => {
        serve({
          days: 30,
          recordedFrom: {
            blocks: iso("2026-11-01T00:00:00"),
            violations: iso("2026-11-21T00:00:00"),
          },
          rows: [ruleWith("rule-a", ["2026-11-30T09:00:00"])],
        });
        await openAt(`${PICKED}&days=30`);

        expect(await readAt("{End}{ArrowLeft}")).toBe(
          "11-30 규칙 위반 1 · 판정 1",
        );
        expect(await readAt(`{End}${"{ArrowLeft}".repeat(10)}`)).toBe(
          "11-21 규칙 위반 0 · 판정 0",
        );
        expect(await readAt(`{End}${"{ArrowLeft}".repeat(11)}`)).toBe(
          "11-20 기록 없음",
        );
      });
    });

    context("판정 기록이 없는 경우", () => {
      it("막음 기록이 있어도 「기록 없음」이다", async () => {
        serve({
          recordedFrom: {
            blocks: iso("2026-11-01T00:00:00"),
            violations: null,
          },
          rows: [HOOK_ROW],
        });
        await openAt(PICKED);

        expect(await readAt("{Home}")).toBe("11-25 00:00 – 01:00 기록 없음");
      });
    });
  });

  describe("판정된 규칙", () => {
    const findJudged = async () =>
      within(
        await screen.findByRole("region", {
          name: "장치의 목록",
          busy: false,
        }),
      ).getByRole("group", { name: "판정된 규칙" });
    const groupsIn = (judged: HTMLElement) =>
      within(judged).getAllByRole("listitem").map(plainText);
    const ruleIn = (id: string, group: Row["group"]): Row => ({
      ...RULE_ROW,
      id,
      group,
    });

    context("묶음 넷의 규칙과 훅이 있는 경우", () => {
      it("판정된 수와 전체를 적고, 묶음마다의 수를 더하면 규칙의 수다", async () => {
        serve({
          rows: [
            HOOK_ROW,
            ruleIn("a", "violated"),
            ruleIn("b", "kept"),
            ruleIn("c", "kept"),
            ruleIn("d", "kept"),
            ruleIn("e", "never-hit"),
            ruleIn("f", "not-judged"),
            ruleIn("g", "not-judged"),
          ],
        });
        await openAt(PICKED);
        const judged = await findJudged();

        expect(plainText(judged)).toContain("판정된규칙5/7");
        expect(groupsIn(judged)).toEqual([
          "위반1",
          "지킴3",
          "걸린적없음1",
          "판정없음2",
        ]);
      });
    });

    context("규칙이 모두 지킴인 경우", () => {
      it("0인 묶음도 보인다", async () => {
        serve({ rows: [ruleIn("a", "kept")] });
        await openAt(PICKED);

        expect(groupsIn(await findJudged())).toEqual([
          "위반0",
          "지킴1",
          "걸린적없음0",
          "판정없음0",
        ]);
      });
    });

    context("훅을 고른 경우", () => {
      it("「바로 다음 차례」가 그 자리에 있다", async () => {
        await openAt(HARNESS);

        expect(
          await screen.findByRole("group", { name: "바로 다음 차례" }),
        ).toBeDefined();
        expect(screen.queryByRole("group", { name: "판정된 규칙" })).toBeNull();
      });
    });
  });

  context("목록을 기다리는 경우", () => {
    it("그래프와 판정된 규칙의 이름이 먼저 보인다", async () => {
      server.use(ruleHandlers.heldList(new Promise(() => {}), RULES));
      await openAt(PICKED);

      const waiting = await screen.findByRole("region", {
        name: "장치의 목록",
        busy: true,
      });
      expect(within(waiting).getByText("규칙을 위반한 때")).toBeDefined();
      expect(within(waiting).getByText("판정된 규칙")).toBeDefined();
      expect(within(waiting).getByText("한 시간에 막대 하나")).toBeDefined();
    });
  });
});

describe("[장치]의 바로 다음 차례", () => {
  const serve = (over: Partial<RulesResponse>) =>
    server.use(ruleHandlers.answeringList(() => ({ ...RULES, ...over })));
  const findNexts = async () =>
    within(await screen.findByRole("list", { name: "바로 다음 차례" }))
      .getAllByRole("listitem")
      .map(plainText);

  it("받은 결과만 받은 차례대로 수와 같이 보인다", async () => {
    serve({
      nextCounts: [
        { next: "blocked-again", blocked: 30 },
        { next: "blocked-other", blocked: 58 },
        { next: "success", blocked: 1649 },
        { next: "no-record", blocked: 4 },
      ],
    });
    await openAt(HARNESS);

    expect(await findNexts()).toEqual([
      "또막힘30",
      "다른장치에막힘58",
      "통과1,649",
      "기록없음4",
    ]);
  });

  describe("프로젝트를 몰라 빠진 수", () => {
    const LEFT_OUT = {
      blocks: "프로젝트를 모르는 막음 18번은 빠져 있다",
      violations: "프로젝트를 모르는 위반 1,204번은 빠져 있다",
    };
    const findKinds = async () => {
      const list = await screen.findByRole("region", {
        name: "장치의 목록",
        busy: false,
      });

      return within(list).getByRole("radiogroup", { name: "종류" });
    };

    context("막음과 위반이 다 빠진 경우", () => {
      it.each(["", "?kind=rule"])(
        "고른 종류와 상관없이 저마다의 수를 종류 아래에 적는다: %s",
        async (search) => {
          serve({ noProjectBlocks: 18, noProjectViolations: 1_204 });
          await openAt(`${HARNESS}${search}`);
          const kinds = await findKinds();

          expect(within(kinds).getByText(LEFT_OUT.blocks)).toBeDefined();
          expect(within(kinds).getByText(LEFT_OUT.violations)).toBeDefined();
          expect(screen.getAllByText(/빠져 있다/)).toHaveLength(2);
        },
      );

      it("라디오의 이름에는 섞이지 않는다", async () => {
        serve({ noProjectBlocks: 18, noProjectViolations: 1_204 });
        await openAt(HARNESS);
        const kinds = within(await findKinds());

        expect(kinds.getAllByRole("radio")).toHaveLength(2);
        expect(kinds.queryByRole("radio", { name: /빠져/ })).toBeNull();
      });
    });

    context("막음만 빠진 경우", () => {
      it("위반의 글은 없다", async () => {
        serve({ noProjectBlocks: 18, noProjectViolations: 0 });
        await openAt(HARNESS);

        expect(
          within(await findKinds()).getByText(LEFT_OUT.blocks),
        ).toBeDefined();
        expect(screen.getAllByText(/빠져 있다/)).toHaveLength(1);
      });
    });

    context("위반만 빠진 경우", () => {
      it("막음의 글은 없다", async () => {
        serve({ noProjectBlocks: 0, noProjectViolations: 1_204 });
        await openAt(HARNESS);

        expect(
          within(await findKinds()).getByText(LEFT_OUT.violations),
        ).toBeDefined();
        expect(screen.getAllByText(/빠져 있다/)).toHaveLength(1);
      });
    });

    context("빠진 것이 없는 경우", () => {
      it("빠진 것이 있다고 적지 않는다", async () => {
        serve({ noProjectBlocks: 0, noProjectViolations: 0 });
        await openAt(HARNESS);
        await findKinds();

        expect(screen.queryByText(/빠져 있다/)).toBeNull();
      });
    });
  });

  context("보일 결과가 하나도 없는 경우", () => {
    const wordsWith = async (blocked: Row["blocked"]) => {
      serve({
        nextCounts: [],
        rows: [{ ...HOOK_ROW, blocked, blockedAt: [] }],
      });
      await openAt(HARNESS);
      const list = await screen.findByRole("region", {
        name: "장치의 목록",
        busy: false,
      });
      const nexts = within(list).getByRole("group", {
        name: "바로 다음 차례",
      });
      expect(within(nexts).queryByRole("listitem")).toBeNull();

      return plainText(nexts);
    };

    it("막음을 센 기간이면 「막음 없음」이라고 적는다", async () => {
      expect(await wordsWith({ value: 0 })).toContain("막음없음");
    });

    it("막음 기록이 없는 기간이면 「기록 없음」이라고 적는다", async () => {
      expect(await wordsWith({ none: "no-record" })).toContain("기록없음");
    });
  });
});

describe("[장치]의 훅 표", () => {
  const OUTSIDE = "하네스 밖의 훅";
  const UNKNOWN = "훅 모름";
  const hook = (id: string, over: Partial<Row>): Row => ({
    ...HOOK_ROW,
    id,
    blockedAt: [],
    ...over,
  });
  const TWO_WORKS = hook("two-works", {
    group: "drifted",
    drifted: { part: 2, whole: 141 },
    blocked: { value: 498 },
    ran: { value: 41_200 },
    againInSession: { value: 390 },
    blockedRate: { part: 498, whole: 41_200 },
    byProject: [
      { project: "sample-shop", blocked: 368 },
      { project: "sample-notes", blocked: 100 },
      { project: "sample-desk", blocked: 30 },
    ],
  });
  const ONE_WORK = hook("one-work", {
    group: "drifted",
    drifted: { part: 1, whole: 96 },
    blocked: { value: 1_130 },
  });
  const ONLY_BLOCKED = hook("only-blocked", {
    blocked: { value: 6 },
    guessed: 2,
    byProject: [{ project: "sample-shop", blocked: 6 }],
  });
  const FEW_BLOCKED = hook("few-blocked", { blocked: { value: 2 } });
  const QUIET = hook("quiet-hook", {
    group: "no-block",
    blocked: { value: 0 },
    ran: { value: 38 },
    byProject: [],
    blockedEver: { value: 7 },
  });
  const IDLE = hook("idle-hook", {
    group: "no-block",
    blocked: { value: 0 },
    ran: { value: 0 },
    byProject: [],
    blockedEver: { value: 0 },
  });
  const OUTSIDE_ROW: Row = {
    ...UNKNOWN_HOOK_ROW,
    kind: "hook-outside",
    blocked: { value: 3 },
  };
  const UNKNOWN_ROW: Row = {
    ...UNKNOWN_HOOK_ROW,
    blocked: { value: 5_000 },
  };
  const ROWS = [
    TWO_WORKS,
    ONE_WORK,
    ONLY_BLOCKED,
    FEW_BLOCKED,
    QUIET,
    IDLE,
    OUTSIDE_ROW,
    UNKNOWN_ROW,
    RULE_ROW,
  ];
  const NAMES = [
    ...ROWS.flatMap(({ id }) => (id === "" ? [] : [id])),
    OUTSIDE,
    UNKNOWN,
  ];

  const serve = (rows: Row[], over: Partial<RulesResponse> = {}) =>
    server.use(ruleHandlers.answeringList(() => ({ ...RULES, ...over, rows })));
  const findTable = async () =>
    within(await screen.findByRole("table", { name: "훅" }));
  const shownNames = async () =>
    (await findTable())
      .getAllByRole("rowheader")
      .map(({ textContent }) =>
        NAMES.find((name) => textContent.includes(name)),
      );
  const rowOf = async (name: string) => {
    const row = (await findTable()).getAllByRole("row").find((candidate) =>
      within(candidate)
        .queryAllByRole("rowheader")
        .some(({ textContent }) => textContent.includes(name)),
    );
    if (!row) throw new Error(`표에 ${name}이 없다`);

    return row;
  };
  const rowText = async (name: string) => plainText(await rowOf(name));
  const headOf = async (name: string) =>
    (await findTable()).getByRole("columnheader", { name });
  const pressHead = async (name: string) =>
    userEvent.click(within(await headOf(name)).getByRole("button"));
  const columns = async () =>
    (await findTable()).getAllByRole("columnheader").slice(1).map(plainText);
  const foldOf = async () =>
    (await findTable()).getByRole("button", { name: /^막음 없음/ });
  beforeEach(() => serve(ROWS));

  context("어긋난 작업이 있는 훅부터 막지 않은 훅까지 있는 경우", () => {
    it("앞의 두 묶음과 맨 아래 두 줄이 보이고, 글 규칙은 없다", async () => {
      await openAt(HARNESS);

      expect(await shownNames()).toEqual([
        "two-works",
        "one-work",
        "only-blocked",
        "few-blocked",
        OUTSIDE,
        UNKNOWN,
      ]);
      const table = await findTable();
      const [title] = table.getAllByRole("columnheader");
      expect(title && plainText(title)).toBe("어긋난작업있음2");
      expect(table.getAllByRole("columnheader").map(plainText)).toContain(
        "어긋난작업없음2",
      );
    });

    it("「막음 없음」은 접혀 있고, 이 기간만인 것과 모든 기간인 것을 갈라 센다", async () => {
      await openAt(HARNESS);
      const fold = await foldOf();

      expect(plainText(fold)).toBe("막음없음2이기간1·읽은모든기간1");
      expect(fold.getAttribute("aria-expanded")).toBe("false");

      await userEvent.click(fold);
      expect(await shownNames()).toEqual([
        "two-works",
        "one-work",
        "only-blocked",
        "few-blocked",
        "quiet-hook",
        "idle-hook",
        OUTSIDE,
        UNKNOWN,
      ]);
      expect(await rowText("quiet-hook")).toContain("전에7번막았다");
    });

    it("훅의 칸에 어긋난 작업 · 가장 많이 막은 프로젝트 · 네 수를 적는다", async () => {
      await openAt(HARNESS);
      const cells = within(await rowOf("two-works"))
        .getAllByRole("cell")
        .map(plainText);

      expect(cells).toEqual([
        "2/141",
        "",
        "sample-shop368·나머지130",
        "498",
        "41,200",
        "390",
        "1.2%",
      ]);
      expect(await rowText("only-blocked")).not.toContain("나머지");
    });

    it("안내 글로 가른 막음이 있는 줄에만 「추정」과 그 수를 적는다", async () => {
      await openAt(HARNESS);

      expect(await rowText("only-blocked")).toContain("추정2");
      expect(await rowText("two-works")).not.toContain("추정");
    });

    it("어느 훅인지 모르는 두 줄은 막음만 세고 돈 횟수는 「기록 없음」이다", async () => {
      await openAt(HARNESS);

      for (const [name, blocks] of [
        [OUTSIDE, "3"],
        [UNKNOWN, "5,000"],
      ] as const) {
        const words = within(await rowOf(name))
          .getAllByRole("cell")
          .map(plainText)
          .filter((text) => text !== "");
        expect(words).toEqual([blocks, "기록없음"]);
      }
    });
  });

  context("색인을 만드는 중인 경우", () => {
    it("「하네스 밖의 훅」의 막음은 0이 아니라 「집계 중」이다", async () => {
      serve([TWO_WORKS, { ...OUTSIDE_ROW, blocked: { none: "counting" } }]);
      await openAt(HARNESS);

      expect(await rowText(OUTSIDE)).toContain("집계중");
    });
  });

  context("「막음」의 열 머리를 누른 경우", () => {
    it("묶음 안에서만 많은 차례가 되고, 맨 아래 두 줄은 그대로다", async () => {
      await openAt(HARNESS);
      expect((await headOf("어긋난 작업")).getAttribute("aria-sort")).toBe(
        "descending",
      );
      const opened = window.history.length;
      await pressHead("막음");

      const byBlocks = [
        "one-work",
        "two-works",
        "only-blocked",
        "few-blocked",
        OUTSIDE,
        UNKNOWN,
      ];
      await waitFor(async () => {
        expect(await shownNames()).toEqual(byBlocks);
      });
      expect((await headOf("막음")).getAttribute("aria-sort")).toBe(
        "descending",
      );
      expect((await headOf("어긋난 작업")).hasAttribute("aria-sort")).toBe(
        false,
      );
      expect([searchValue("sort"), searchValue("dir")]).toEqual([
        "blocked",
        "desc",
      ]);
      expect(window.history.length).toBe(opened);

      cleanup();
      await openAt(`${HARNESS}${window.location.search}`);
      expect(await shownNames()).toEqual(byBlocks);
    });

    it("한 번 더 누르면 적은 차례가 된다", async () => {
      await openAt(HARNESS);
      await pressHead("막음");
      await waitFor(() => {
        expect(searchValue("dir")).toBe("desc");
      });
      await pressHead("막음");

      await waitFor(async () => {
        expect(await shownNames()).toEqual([
          "two-works",
          "one-work",
          "few-blocked",
          "only-blocked",
          OUTSIDE,
          UNKNOWN,
        ]);
      });
      expect((await headOf("막음")).getAttribute("aria-sort")).toBe(
        "ascending",
      );
    });
  });

  describe("자리에 따른 칸", () => {
    const COUNTS = ["막음", "돈횟수", "세션안거듭", "막은비율"];
    const topColumns = async (count: number) =>
      (await columns()).slice(0, count);

    it("하네스에는 막은 프로젝트가 있고, 프로젝트에는 없다", async () => {
      await openAt(HARNESS);
      expect(await topColumns(7)).toEqual([
        "어긋난작업",
        "막은때",
        "막은프로젝트",
        ...COUNTS,
      ]);

      cleanup();
      await openAt(DEVICES);
      expect(await topColumns(6)).toEqual(["어긋난작업", "막은때", ...COUNTS]);
      expect(await columns()).not.toContain("막은프로젝트");
    });

    context("훅을 고른 경우", () => {
      it("하네스에서도 막은 프로젝트를 뺀다", async () => {
        await openAt(`${HARNESS}?hook=two-works`);

        expect(await topColumns(6)).toEqual([
          "어긋난작업",
          "막은때",
          ...COUNTS,
        ]);
      });
    });

    context("막은 프로젝트를 두면 그래프가 좁아지는 본문인 경우", () => {
      it("하네스에서도 막은 프로젝트만 뺀다", async () => {
        stubWidths(996);
        await openAt(HARNESS);

        expect(await topColumns(6)).toEqual([
          "어긋난작업",
          "막은때",
          ...COUNTS,
        ]);
      });
    });

    context("수의 칸을 다 두면 그래프가 좁아지는 본문인 경우", () => {
      it.each([
        ["창 720", 632, HARNESS],
        ["상세를 연 창 1280", 776, `${HARNESS}?hook=two-works`],
      ])(
        "%s에서는 이름 · 어긋난 작업 · 그래프 · 막음만 있다",
        async (_, width, address) => {
          stubWidths(width);
          await openAt(address);

          expect(await topColumns(3)).toEqual(["어긋난작업", "막은때", "막음"]);
          for (const gone of ["막은프로젝트", ...COUNTS.slice(1)]) {
            expect(await columns()).not.toContain(gone);
          }
        },
      );
    });

    context("상세를 연 창 1440인 경우", () => {
      it("네 수의 칸이 그대로 있다", async () => {
        stubWidths(936);
        await openAt(`${HARNESS}?hook=two-works`);

        expect(await topColumns(6)).toEqual([
          "어긋난작업",
          "막은때",
          ...COUNTS,
        ]);
      });
    });
  });

  context("막음이 있는 훅이 하나도 없는 경우", () => {
    it("「막음 없음」이 처음부터 펴져 있고, 전에 막은 수와 돌지 않은 것을 적는다", async () => {
      serve([QUIET, IDLE]);
      await openAt(HARNESS);

      expect(await shownNames()).toEqual(["quiet-hook", "idle-hook"]);
      const quiet = await rowText("quiet-hook");
      expect(quiet).toContain("이기간·전에7번막았다");
      expect(quiet).toContain("38");
      const idle = await rowText("idle-hook");
      expect(idle).toContain("읽은모든기간");
      expect(idle).toMatch(/아예돌지않았다0$/);
    });

    context("지난 기간인 경우", () => {
      it("막음이 그 뒤일 수도 있어 「전에」라고 적지 않는다", async () => {
        serve([QUIET], { lastDay: "2026-11-20" });
        await openAt(`${HARNESS}?day=2026-11-20`);

        expect(await rowText("quiet-hook")).toContain("이기간·다른때7번막았다");
      });
    });
  });

  context("고른 기간에 막음 기록이 없는 경우", () => {
    it("「막음 없음」으로 세지 않고 「기록 없음」으로 센다", async () => {
      const none = { none: "no-record" } as const;
      serve([
        {
          ...QUIET,
          drifted: none,
          blocked: none,
          ran: none,
          againInSession: none,
          blockedRate: none,
        },
      ]);
      await openAt(HARNESS);

      const [title] = (await findTable()).getAllByRole("columnheader");
      expect(title && plainText(title)).toBe("막음없음0·기록없음1");
      expect(await rowText("quiet-hook")).toContain("기록없음");
      expect(await rowText("quiet-hook")).not.toContain("전에");
    });
  });

  context("줄을 누른 경우", () => {
    it("주소에 그 훅이 담기고 그 줄이 고른 것이 된다", async () => {
      await openAt(HARNESS);
      await userEvent.click(
        (await findTable()).getByRole("button", { name: /^one-work/ }),
      );

      await waitFor(() => {
        expect(searchValue("hook")).toBe("one-work");
      });
      expect((await rowOf("one-work")).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect((await rowOf("two-works")).getAttribute("aria-selected")).toBe(
        "false",
      );
    });
  });

  context("접힌 묶음의 훅이 적힌 주소인 경우", () => {
    it("그 묶음을 펴서 고른 줄을 보인다", async () => {
      await openAt(`${HARNESS}?hook=quiet-hook`);

      expect((await rowOf("quiet-hook")).getAttribute("aria-selected")).toBe(
        "true",
      );
    });
  });

  context("상세를 열지 않고 화살표를 누른 경우", () => {
    it("접힌 줄을 건너 초점만 옮기고, Enter를 누르면 그 줄을 연다", async () => {
      await openAt(HARNESS);
      const first = (await findTable()).getByRole("button", {
        name: /^few-blocked/,
      });
      act(() => first.focus());
      const focused = () => document.activeElement?.textContent ?? "";

      await userEvent.keyboard("{ArrowDown}");
      expect(focused()).toContain(OUTSIDE);
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      expect(focused()).toContain(UNKNOWN);
      expect(searchValue("hook")).toBeNull();

      await userEvent.keyboard("{Enter}");
      await waitFor(() => {
        expect(searchValue("hook")).toBe("~unknown");
      });
    });
  });

  describe("목록에 넣지 않은 훅", () => {
    const serveOffList = (offListHooks: RulesResponse["offListHooks"]) =>
      server.use(ruleHandlers.list({ ...RULES, offListHooks }));
    const findOffList = () =>
      screen.findByRole("button", { name: /^목록에 넣지 않은 훅/ });

    context("수를 누른 경우", () => {
      it("이름과 줄 수가 보이고, 표에 없는 이름을 가린다", async () => {
        serveOffList([
          { name: "sample-format", lines: 3, inTable: true },
          { name: "rule-log-brand-new", lines: 1, inTable: false },
        ]);
        await openAt(HARNESS);
        const button = await findOffList();

        expect(plainText(button)).toBe("목록에넣지않은훅2");
        expect(screen.queryByText("sample-format")).toBeNull();
        await userEvent.click(button);
        expect(
          within(screen.getByRole("list", { name: "목록에 넣지 않은 훅" }))
            .getAllByRole("listitem")
            .map(plainText),
        ).toEqual(["sample-format3줄", "rule-log-brand-new1줄표에없는이름"]);
      });
    });

    context("뺀 훅이 없는 경우", () => {
      it("수를 보이지 않는다", async () => {
        serveOffList([]);
        await openAt(HARNESS);
        await findTable();

        expect(screen.queryByText(/^목록에 넣지 않은 훅/)).toBeNull();
      });
    });
  });
});

describe("[장치]의 규칙 표", () => {
  const PICKED = `${HARNESS}?kind=rule`;
  const judged = (
    violated: number,
    kept: number,
    notApplicable = 0,
    unknown = 0,
  ): Partial<Row> => ({
    judgments: { violated, kept, notApplicable, unknown },
    violationRate: { part: violated, whole: violated + kept },
  });
  const rule = (id: string, over: Partial<Row>): Row => ({
    ...RULE_ROW,
    id,
    violatedAt: [],
    judgedAt: [],
    ...over,
  });
  const WIDE = rule("wide-drift", {
    group: "violated",
    drifted: { part: 3, whole: 5 },
    files: ["testing.md"],
    ...judged(6, 44, 2),
  });
  const MANY = rule("many-broken", {
    group: "violated",
    drifted: { part: 2, whole: 4 },
    files: ["api.md", "hooks.md", "react.md"],
    ...judged(30, 10, 1),
  });
  const FEW = rule("few-judged", {
    group: "violated",
    drifted: { part: 1, whole: 4 },
    ...judged(2, 2, 9),
  });
  const KEPT = rule("kept-rule", { group: "kept", ...judged(0, 12) });
  const NEVER = rule("never-hit-rule", {
    group: "never-hit",
    drifted: { part: 0, whole: 0 },
    ...judged(0, 0, 2, 1),
  });
  const notJudged = (id: string, ever: number) =>
    rule(id, {
      group: "not-judged",
      drifted: { part: 0, whole: 0 },
      judgments: { none: "no-record" },
      violationRate: { none: "no-record" },
      judgedEver: { value: ever },
    });
  const BEFORE = notJudged("judged-before", 7);
  const UNJUDGED = notJudged("never-judged", 0);
  const ROWS = [WIDE, MANY, FEW, KEPT, NEVER, BEFORE, UNJUDGED];

  const serve = (rows: Row[], over: Partial<RulesResponse> = {}) =>
    server.use(
      ruleHandlers.answeringList(() => ({
        ...RULES,
        recordedFrom: {
          blocks: RULES.recordedFrom.blocks,
          violations: new Date("2026-11-21T09:00:00").toISOString(),
        },
        judgments: {
          must: { violated: 36, kept: 54, notApplicable: 3, unknown: 1 },
          recommended: { violated: 2, kept: 14, notApplicable: 11, unknown: 0 },
        },
        ...over,
        rows: [HOOK_ROW, ...rows],
      })),
    );
  const findTable = async () =>
    within(await screen.findByRole("table", { name: "규칙" }));
  const shownNames = async () =>
    (await findTable())
      .queryAllByRole("rowheader")
      .map(({ textContent }) =>
        [HOOK_ROW, ...ROWS]
          .map(({ id }) => id)
          .find((id) => textContent.includes(id)),
      );
  const rowOf = async (name: string) => {
    const row = (await findTable()).getAllByRole("row").find((candidate) =>
      within(candidate)
        .queryAllByRole("rowheader")
        .some(({ textContent }) => textContent.includes(name)),
    );
    if (!row) throw new Error(`표에 ${name}이 없다`);

    return row;
  };
  const cellsOf = async (name: string) =>
    within(await rowOf(name))
      .getAllByRole("cell")
      .map(plainText);
  const foldOf = async (name: RegExp) =>
    (await findTable()).getByRole("button", { name });
  const openFold = async (name: RegExp) => userEvent.click(await foldOf(name));
  const headOf = async (name: string) =>
    (await findTable()).getByRole("columnheader", { name });
  const pressHead = async (name: string) =>
    userEvent.click(within(await headOf(name)).getByRole("button"));
  const KEPT_FOLD = /^지킨 규칙/;
  const NEVER_FOLD = /^걸린 적 없음/;
  const UNJUDGED_FOLD = /^판정 없음/;
  const COLUMNS = [
    "어긋난브랜치",
    "위반한때",
    "규칙이있는파일",
    "위반",
    "지킴",
    "해당없음",
    "위반비율",
  ];
  const columns = async () => {
    const heads = (await findTable())
      .getAllByRole("columnheader")
      .map(plainText);

    return COLUMNS.filter((name) => heads.includes(name));
  };

  beforeEach(() => serve(ROWS));

  context("네 묶음의 규칙과 훅이 있는 경우", () => {
    it("위반한 규칙만 펴져 있고, 훅은 없다", async () => {
      await openAt(PICKED);

      expect(await shownNames()).toEqual([
        "wide-drift",
        "many-broken",
        "few-judged",
      ]);
      expect(screen.queryByRole("table", { name: "훅" })).toBeNull();
    });

    it("접힌 묶음의 머리에 규칙의 수가 있다", async () => {
      await openAt(PICKED);

      for (const [name, words] of [
        [KEPT_FOLD, "지킨규칙1"],
        [NEVER_FOLD, "걸린적없음1"],
        [UNJUDGED_FOLD, "판정없음2"],
      ] as const) {
        const fold = await foldOf(name);
        expect(plainText(fold)).toContain(words);
        expect(fold.getAttribute("aria-expanded")).toBe("false");
      }
    });

    it("「위반한 규칙」의 머리 옆에 필수와 권장의 위반을 나눠 적는다", async () => {
      await openAt(PICKED);
      const [head] = (await findTable()).getAllByRole("row");

      expect(head && plainText(head)).toMatch(
        /^위반한규칙3.*필수위반36·권장위반2/,
      );
    });

    it("「걸린 적 없음」의 머리에 판정 기록이 시작된 날을 적는다", async () => {
      await openAt(PICKED);
      const table = await findTable();
      const head = table
        .getAllByRole("row")
        .find((row) => within(row).queryByRole("button", { name: NEVER_FOLD }));

      expect(head && plainText(head)).toContain("11-21");
    });
  });

  context("위반 6과 지킴 44인 규칙인 경우", () => {
    it("줄에 어긋난 브랜치 · 파일 · 세 판정의 수 · 위반 비율을 적는다", async () => {
      await openAt(PICKED);

      expect(await cellsOf("wide-drift")).toEqual([
        "3/5",
        "",
        "testing.md",
        "6",
        "44",
        "2",
        "12%",
      ]);
    });
  });

  context("규칙이 있는 파일이 셋인 경우", () => {
    it("첫 이름과 나머지의 수를 적는다", async () => {
      await openAt(PICKED);

      expect(await cellsOf("many-broken")).toContain("api.md외2");
    });
  });

  context("위반과 지킴을 더해 다섯보다 적은 경우", () => {
    it("비율 대신 위반과 그 합을 적는다", async () => {
      await openAt(PICKED);

      expect((await cellsOf("few-judged")).at(-1)).toBe("2/4");
    });
  });

  context("해당 없음과 모름뿐인 규칙인 경우", () => {
    it("「걸린 적 없음」에 있고 어긋난 브랜치와 위반 비율이 비어 있다", async () => {
      await openAt(PICKED);
      await openFold(NEVER_FOLD);

      expect(await shownNames()).toContain("never-hit-rule");
      const cells = await cellsOf("never-hit-rule");
      expect(cells[0]).toBe("");
      expect(cells.slice(-4)).toEqual(["0", "0", "2", ""]);
    });
  });

  context("「판정 없음」을 편 경우", () => {
    it("수의 칸을 비우고, 이 기간 전에 한 판정의 수만 글로 적는다", async () => {
      await openAt(PICKED);
      await openFold(UNJUDGED_FOLD);

      const never = plainText(await rowOf("never-judged"));
      expect(never).toContain("판정없음");
      expect(never).not.toMatch(/\d/);
      const before = plainText(await rowOf("judged-before"));
      expect(before).toContain("이기간·전에7번판정했다");
      expect(before.replace("전에7번", "")).not.toMatch(/\d/);
    });

    context("지난 기간인 경우", () => {
      it("판정이 그 뒤일 수도 있어 「전에」라고 적지 않는다", async () => {
        serve(ROWS, { lastDay: "2026-11-24" });
        await openAt(`${PICKED}&day=2026-11-24`);
        await openFold(UNJUDGED_FOLD);

        expect(plainText(await rowOf("judged-before"))).toContain(
          "이기간·다른때7번판정했다",
        );
      });
    });
  });

  context("위반한 규칙이 없는 경우", () => {
    it("첫 묶음이 처음부터 펴져 있다", async () => {
      serve([KEPT, NEVER, UNJUDGED]);
      await openAt(PICKED);

      expect(await shownNames()).toEqual(["kept-rule"]);
    });

    context("지킨 규칙도 없는 경우", () => {
      it("그다음 묶음이 펴져 있다", async () => {
        serve([UNJUDGED]);
        await openAt(PICKED);

        expect(await shownNames()).toEqual(["never-judged"]);
      });
    });
  });

  context("「위반」의 열 머리를 누른 경우", () => {
    it("많은 차례가 되고 주소에 담겨, 다시 열어도 그 차례다", async () => {
      await openAt(PICKED);
      expect((await headOf("어긋난 브랜치")).getAttribute("aria-sort")).toBe(
        "descending",
      );
      await pressHead("위반");

      const byViolated = ["many-broken", "wide-drift", "few-judged"];
      await waitFor(async () => {
        expect(await shownNames()).toEqual(byViolated);
      });
      expect((await headOf("위반")).getAttribute("aria-sort")).toBe(
        "descending",
      );
      expect([searchValue("sort"), searchValue("dir")]).toEqual([
        "violated",
        "desc",
      ]);

      cleanup();
      await openAt(`${HARNESS}${window.location.search}`);
      expect(await shownNames()).toEqual(byViolated);
    });
  });

  context("열 머리마다 누른 경우", () => {
    it.each([
      ["지킴", "kept", ["wide-drift", "many-broken", "few-judged"]],
      [
        "해당 없음",
        "notApplicable",
        ["few-judged", "wide-drift", "many-broken"],
      ],
      [
        "위반 비율",
        "violationRate",
        ["many-broken", "few-judged", "wide-drift"],
      ],
    ])("「%s」의 많은 차례가 된다", async (head, key, names) => {
      await openAt(PICKED);
      await pressHead(head);

      await waitFor(async () => {
        expect(await shownNames()).toEqual(names);
      });
      expect(searchValue("sort")).toBe(key);
    });
  });

  context("다른 종류의 차례가 적힌 주소인 경우", () => {
    it("처음의 차례로 보인다", async () => {
      await openAt(`${PICKED}&sort=blocked&dir=asc`);

      expect(await shownNames()).toEqual([
        "wide-drift",
        "many-broken",
        "few-judged",
      ]);
      expect((await headOf("어긋난 브랜치")).getAttribute("aria-sort")).toBe(
        "descending",
      );
    });
  });

  describe("자리에 따른 칸", () => {
    const LEFT_BY_WIDTH = [
      COLUMNS,
      COLUMNS.filter((name) => name !== "규칙이있는파일"),
      ["어긋난브랜치", "위반한때", "위반", "지킴", "위반비율"],
      ["어긋난브랜치", "위반한때", "위반", "위반비율"],
      ["어긋난브랜치", "위반한때", "위반"],
    ];

    it.each([
      ["창 1440", 1336, 0],
      ["상세를 연 창 1440", 936, 1],
      ["상세를 연 창 1280", 776, 3],
      ["창 720", 632, 4],
    ])("%s의 칸", async (_, width, step) => {
      stubWidths(width);
      await openAt(PICKED);

      expect(await columns()).toEqual(LEFT_BY_WIDTH[step]);
    });

    it("좁아질수록 파일 · 해당 없음 · 지킴 · 위반 비율의 차례로 빠진다", async () => {
      const steps: number[] = [];
      for (const width of [1336, 1000, 900, 840, 780, 720, 660, 600]) {
        stubWidths(width);
        await openAt(PICKED);
        const left = (await columns()).join();
        steps.push(LEFT_BY_WIDTH.findIndex((names) => names.join() === left));
        cleanup();
      }

      expect(steps).not.toContain(-1);
      expect(steps).toEqual(steps.toSorted((a, b) => a - b));
      expect(new Set(steps).size).toBeGreaterThan(3);
    });
  });

  context("줄을 누른 경우", () => {
    it("주소에 그 규칙이 담기고 그 줄이 고른 것이 된다", async () => {
      await openAt(PICKED);
      await userEvent.click(
        (await findTable()).getByRole("button", { name: /^many-broken/ }),
      );

      await waitFor(() => {
        expect(searchValue("rule")).toBe("many-broken");
      });
      expect((await rowOf("many-broken")).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect((await rowOf("wide-drift")).getAttribute("aria-selected")).toBe(
        "false",
      );
    });
  });

  context("고르지 않고 화살표를 누른 경우", () => {
    it("접힌 줄을 건너 초점만 옮기고, Enter를 누르면 그 줄을 고른다", async () => {
      await openAt(PICKED);
      const first = (await findTable()).getByRole("button", {
        name: /^wide-drift/,
      });
      act(() => first.focus());
      await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");

      expect(document.activeElement?.textContent).toContain("few-judged");
      expect(searchValue("rule")).toBeNull();
      await userEvent.keyboard("{Enter}");
      await waitFor(() => {
        expect(searchValue("rule")).toBe("few-judged");
      });
    });
  });

  context("접힌 묶음의 규칙이 적힌 주소인 경우", () => {
    it.each(["kept-rule", "never-hit-rule", "judged-before"])(
      "그 묶음만 펴서 고른 줄을 보인다: %s",
      async (id) => {
        await openAt(`${PICKED}&rule=${id}`);

        expect((await rowOf(id)).getAttribute("aria-selected")).toBe("true");
        expect((await shownNames()).slice(0, 4)).toContain(id);
        expect(screen.queryByText(/기록에서 찾지 못했다/)).toBeNull();
      },
    );
  });

  context("기록에 없는 규칙이 적힌 주소인 경우", () => {
    it("주소에서 빼고 알리며, 표는 보인다", async () => {
      await openAt(`${PICKED}&rule=no-such-rule`);

      expect(
        await screen.findByText("주소의 규칙을 기록에서 찾지 못했다"),
      ).toBeDefined();
      expect(searchValue("rule")).toBeNull();
      expect(searchValue("kind")).toBe("rule");
      expect(await shownNames()).toHaveLength(3);
    });
  });

  context("목록을 기다리는 경우", () => {
    it("규칙의 칸이 먼저 보이고 훅의 칸은 없다", async () => {
      server.use(ruleHandlers.heldList(new Promise(() => {}), RULES));
      await openAt(PICKED);
      const waiting = within(
        await screen.findByRole("region", { name: "장치의 목록", busy: true }),
      );

      for (const name of [
        "위반한 규칙",
        "어긋난 브랜치",
        "규칙이 있는 파일",
        "위반 비율",
      ]) {
        expect(waiting.getByText(name)).toBeDefined();
      }
      expect(waiting.queryByText("어긋난 작업")).toBeNull();
      expect(waiting.queryByText("돈 횟수")).toBeNull();
      expect(waiting.queryByText("막은 프로젝트")).toBeNull();
    });
  });
});
