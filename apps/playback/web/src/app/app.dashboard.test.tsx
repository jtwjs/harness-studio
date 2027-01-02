import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dashboardHandlers,
  dashboardOf,
} from "@/entities/day/api/dashboard.msw.ts";
import type { DashboardResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import {
  findScreen,
  openAt,
  plainText,
  prepareApp,
  press,
  searchValue,
  SHOP,
  tabs,
  WORKS,
} from "./test/open-app.tsx";

const DASHBOARD = "대시보드";
const HARNESS = "/devices";

const pickedPeriod = async () =>
  within(await screen.findByRole("group", { name: "기간" })).getByRole(
    "button",
    { pressed: true },
  ).textContent;

const dashboardLink = () =>
  within(screen.getByRole("navigation", { name: "프로젝트" })).getByRole(
    "link",
    { name: DASHBOARD },
  );

const findSummary = () =>
  screen.findByRole("region", { name: "요약", busy: false });
/** 위 칸 하나의 글이다. */
const totalText = async (name: string) =>
  plainText(
    within(
      within(await findSummary()).getByRole("group", { name: "합계" }),
    ).getByRole("group", { name }),
  );

const answerTotals = (totals: Partial<DashboardResponse["totals"]>) =>
  server.use(
    dashboardHandlers.every((days, lastDay) => {
      const answer = dashboardOf(days, lastDay);

      return { ...answer, totals: { ...answer.totals, ...totals } };
    }),
  );

const tellChanged = () => {
  const [source, ...others] = FakeEventSource.live;
  if (!source) throw new Error("알림을 듣지 않는다");
  expect(others).toEqual([]);
  act(() => {
    source.connect();
    source.send(
      JSON.stringify({ projects: ["sample-notes"], listChanged: false }),
    );
  });
};

/** 받기 시작한 것이 화면에 그려질 틈을 준다. */
const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });

/** 7일의 답을 `release`를 부를 때까지 붙든다. `asked`는 7일을 물으면 끝난다. */
const holdWeek = () => {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  const { promise: asked, resolve: onAsked } = Promise.withResolvers<void>();
  server.use(dashboardHandlers.held(released, 7, onAsked));

  return { asked, release };
};

prepareApp();
afterEach(() => {
  vi.useRealTimers();
});

describe("앱의 첫 주소", () => {
  it("대시보드를 열고, 메뉴에서 지금 화면으로 표시한다", async () => {
    await openAt("/");

    expect(await findScreen(DASHBOARD)).toBeDefined();
    expect(window.location.pathname).toBe("/");
    expect(dashboardLink().getAttribute("aria-current")).toBe("true");
    expect(screen.queryByRole("navigation", { name: "화면" })).toBeNull();
  });
});

describe("메뉴의 「대시보드」", () => {
  it.each([
    ["타임라인", SHOP, "sample-shop"],
    ["작업", WORKS, "sample-shop"],
    ["장치", "/p/sample-shop/devices", "sample-shop"],
    ["Harness", HARNESS, "Harness"],
  ])("%s 화면에서 누르면 대시보드로 돌아온다", async (_name, path, title) => {
    await openAt(path);
    await findScreen(title);
    expect(tabs().length).toBeGreaterThan(0);
    await userEvent.click(dashboardLink());

    expect(await findScreen(DASHBOARD)).toBeDefined();
    expect(window.location.pathname).toBe("/");
  });
});

describe("대시보드의 기간", () => {
  context("주소에 기간이 없는 경우", () => {
    it("7일이 골라져 있고, 30일을 누른 뒤의 주소를 다시 열면 30일이다", async () => {
      await openAt("/");
      expect(await pickedPeriod()).toBe("7일");
      const { length } = window.history;

      await press("30일");
      expect(await pickedPeriod()).toBe("30일");
      expect(searchValue("days")).toBe("30");
      expect(window.history.length).toBe(length);

      const address = `${window.location.pathname}${window.location.search}`;
      cleanup();
      await openAt(address);
      expect(await pickedPeriod()).toBe("30일");
    });
  });
});

describe("대시보드의 위 칸", () => {
  it("작업한 프로젝트 · 판정된 규칙 · 규칙 준수율의 수를 그 바탕과 같이 보인다", async () => {
    await openAt("/");

    expect(await totalText("작업한 프로젝트")).toContain("2/3");
    expect(await totalText("판정된 규칙")).toContain("12/20");
    const rate = await totalText("규칙 준수율");
    expect(rate).toContain("86%");
    expect(rate).toContain("12/14");
    expect(rate).toContain("위반2");
    expect(rate).toContain("프로젝트2개의판정");
    expect(rate).not.toContain("부터");
  });

  context("고른 기간에 판정이 하나도 없는 경우", () => {
    it("판정된 규칙과 규칙 준수율에 「기록 없음」을 쓰고 0을 쓰지 않는다", async () => {
      answerTotals({
        judged: { none: "no-record" },
        verdicts: { none: "no-record" },
      });
      await openAt("/");

      for (const name of ["판정된 규칙", "규칙 준수율"]) {
        expect(await totalText(name)).toContain("기록없음");
        expect(await totalText(name)).not.toMatch(/\d/);
      }
    });
  });

  context("규칙 파일을 못 읽은 프로젝트가 있는 경우", () => {
    it("판정된 규칙만 못 읽음이고 규칙 파일을 읽지 못했다고 쓴다", async () => {
      answerTotals({ judged: { none: "unreadable" } });
      await openAt("/");

      const judged = await totalText("판정된 규칙");
      expect(judged).toContain("못읽음");
      expect(judged).toContain("규칙파일을읽지못했어요");
      expect(await totalText("규칙 준수율")).toContain("86%");
    });
  });

  context("규칙 기록을 못 읽은 경우", () => {
    it("두 칸에 규칙 기록을 읽지 못했다고 쓴다", async () => {
      answerTotals({
        judged: { none: "unreadable" },
        verdicts: { none: "unreadable" },
      });
      await openAt("/");

      for (const name of ["판정된 규칙", "규칙 준수율"]) {
        expect(await totalText(name)).toContain("규칙기록을읽지못했어요");
      }
    });
  });

  context("규칙 기록이 30일의 중간에 시작된 경우", () => {
    it("규칙 준수율에 시작된 날을 쓰고, 하루에는 쓰지 않는다", async () => {
      server.use(
        dashboardHandlers.every((days, lastDay) => {
          const answer = dashboardOf(days, lastDay);

          return {
            ...answer,
            firstVerdictAt:
              days === 1
                ? (answer.slotStarts[10] ?? null)
                : new Date("2026-11-20T10:00:00").toISOString(),
          };
        }),
      );
      await openAt("/?days=30");
      expect(await totalText("규칙 준수율")).toContain("11-20부터");

      await press("하루");
      await waitFor(async () => {
        expect(await pickedPeriod()).toBe("하루");
      });
      expect(await totalText("규칙 준수율")).not.toContain("부터");
    });
  });

  context("색인을 만드는 중인 경우", () => {
    it("작업한 프로젝트만 「집계 중」이고 규칙의 수는 그대로다", async () => {
      answerTotals({
        worked: { none: "counting" },
        bars: { none: "counting" },
      });
      await openAt("/");

      expect(await totalText("작업한 프로젝트")).toContain("집계중");
      expect(await totalText("작업한 프로젝트")).not.toMatch(/\d/);
      expect(await totalText("규칙 준수율")).toContain("86%");
    });
  });

  context("세션 기록을 못 읽은 프로젝트가 있는 경우", () => {
    it("작업한 프로젝트에 뺀 프로젝트의 수를 쓴다", async () => {
      answerTotals({ worked: { value: 1, added: 3, unread: 1 } });
      await openAt("/");

      const worked = await totalText("작업한 프로젝트");
      expect(worked).toContain("1/3");
      expect(worked).toContain("1개못읽음");
    });
  });
});

describe("대시보드의 답", () => {
  context("기간을 바꾸고 답이 아직 안 온 경우", () => {
    it("앞 기간의 수를 남기지 않고 뼈대를 보인 뒤, 오면 새 수를 보인다", async () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      await openAt("/");
      expect(await totalText("규칙 준수율")).toContain("12/14");
      server.use(dashboardHandlers.held(promise, 30));
      await press("30일");

      expect(
        await screen.findByRole("region", { name: "요약", busy: true }),
      ).toBeDefined();
      expect(screen.queryByText(/86%/)).toBeNull();
      expect(await pickedPeriod()).toBe("30일");

      resolve();
      expect(await totalText("규칙 준수율")).toContain("86%");
    });
  });

  context("서버가 답하지 않는 경우", () => {
    it("까닭을 보이고, 「다시 시도」를 누르면 다시 받는다", async () => {
      server.use(dashboardHandlers.silent());
      await openAt("/");

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain("대시보드를 불러오지 못했어요");
      expect(alert.textContent).toContain("서버가 켜져 있는지 확인해 주세요");

      await press("다시 시도");
      expect(await totalText("규칙 준수율")).toContain("86%");
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  context("세션 기록의 폴더를 못 읽은 경우", () => {
    it("폴더를 못 읽었다고 쓰고 기록 폴더를 여는 단추를 둔다", async () => {
      server.use(dashboardHandlers.unreadable());
      await openAt("/");

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain("세션 기록 폴더를 읽지 못했어요");
      await userEvent.click(
        within(alert).getByRole("button", { name: "기록 폴더" }),
      );

      expect(
        await screen.findByRole("dialog", { name: /^기록 폴더/ }),
      ).toBeDefined();
    });
  });

  context("기록이 바뀌어 저절로 다시 받는 동안인 경우", () => {
    it("앞의 수를 그대로 두고 받는 중이라고 하지 않는다", async () => {
      await openAt("/");
      await totalText("규칙 준수율");
      const { asked, release } = holdWeek();
      tellChanged();
      await asked;
      await settle();

      expect(screen.queryByText("받는 중")).toBeNull();
      expect(await totalText("규칙 준수율")).toContain("12/14");
      release();
    });
  });

  context("이미 받은 기간으로 돌아와 다시 받는 동안인 경우", () => {
    it("앞의 수를 보이고 기간 옆에 받는 중이라고 쓴다", async () => {
      await openAt("/");
      await totalText("규칙 준수율");
      await press("30일");
      await totalText("규칙 준수율");
      const { asked, release } = holdWeek();
      // 받은 지 1초가 안 된 답은 TanStack Query가 다시 받지 않는다.
      vi.setSystemTime(Date.now() + 2000);
      await press("7일");
      await asked;

      expect(await screen.findByText("받는 중")).toBeDefined();
      expect(await totalText("규칙 준수율")).toContain("12/14");
      release();
      await waitFor(() => {
        expect(screen.queryByText("받는 중")).toBeNull();
      });
    });
  });

  context("기록이 바뀌었다는 알림이 온 경우", () => {
    it("새 수를 받고, 받지 못하면 앞의 수를 두고 띠로 알린다", async () => {
      await openAt("/");
      await totalText("규칙 준수율");
      answerTotals({ verdicts: { kept: 19, violated: 1, projects: 2 } });
      tellChanged();
      await waitFor(async () => {
        expect(await totalText("규칙 준수율")).toContain("19/20");
      });

      server.use(dashboardHandlers.silent());
      tellChanged();

      expect((await screen.findByRole("alert")).textContent).toContain(
        "새 기록을 받지 못했어요",
      );
      expect(await totalText("규칙 준수율")).toContain("19/20");

      await press("다시 시도");
      await waitFor(() => {
        expect(screen.queryByRole("alert")).toBeNull();
      });
    });
  });
});
