import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import {
  dayHandlers,
  sampleActivity,
  sampleDay,
  sampleProjects,
} from "@/entities/day/api/day.msw.ts";
import type { DayResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import {
  DAY_BEFORE,
  FLOOR_X,
  LAST_DAY,
  SHOP,
  centeredAt,
  emptyDay,
  findBlock,
  findBoard,
  findDetail,
  findFloor,
  findScreen,
  findStrip,
  isDisabled,
  laneTexts,
  openAt,
  prepareApp,
  press,
  pressOnStrip,
  pressStripAt,
  searchValue,
  serveEmptyDay,
  stripText,
} from "./test/open-app.tsx";

prepareApp();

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

  // React는 따로 붙은 경계 둘이 같이 기다리면 서로를 끝없이 깨운다. 이벤트 루프가 돌지 않아 제한 시간이 걸리지 않으니 수로 끊는다.
  context("하루와 날마다의 수가 둘 다 늦는 경우", () => {
    it("기다리는 동안 그리기를 되풀이하지 않는다", async () => {
      server.use(
        http.get("/api/projects/:project/days/:day", () => delay(300)),
        http.get("/api/projects/:project/activity/:day", () => delay(300)),
      );
      let commits = 0;
      await openAt(SHOP, () => {
        commits += 1;
        if (commits === 100) throw new Error("100번 그렸다");
      });
      await act(() => delay(50));
      await findBoard();

      expect(commits).toBeLessThan(100);
      expect(await stripText()).toContain("행동");
    });
  });

  context("날마다의 수를 다시 받는 경우", () => {
    it("답이 올 때까지 알림과 초점을 두고, 또 실패하면 「다시 시도」에, 받으면 본문에 초점을 둔다", async () => {
      server.use(dayHandlers.failedActivity());
      await openAt(SHOP);
      await screen.findByText("날마다의 수를 받지 못했다");
      await findFloor();
      const retryAfter = async () => {
        const { promise, resolve } = Promise.withResolvers<void>();
        server.use(
          http.get("/api/projects/:project/activity/:day", () => promise, {
            once: true,
          }),
        );
        await press("다시 시도");
        const waiting = await screen.findByRole("button", { name: "받는 중" });
        expect(screen.getByText("날마다의 수를 받지 못했다")).toBeDefined();
        expect(document.activeElement).toBe(waiting);

        return resolve;
      };

      const failAgain = await retryAfter();
      failAgain();
      const retry = await screen.findByRole("button", { name: "다시 시도" });
      await waitFor(() => {
        expect(document.activeElement).toBe(retry);
      });

      server.use(dayHandlers.everyActivity());
      const receive = await retryAfter();
      receive();
      await waitFor(() => {
        expect(screen.queryByText("날마다의 수를 받지 못했다")).toBeNull();
      });
      expect(document.activeElement).toBe(screen.getByRole("main"));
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
    act(() =>
      listening().send(JSON.stringify({ projects, listChanged: false })),
    );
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

describe("못 읽은 에이전트 기록이 있는 날", () => {
  it("그 수를 타임라인 위에 보인다", async () => {
    await openAt(SHOP);

    expect(await screen.findByText("못 읽은 에이전트 기록 1")).toBeDefined();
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
      expect(screen.queryByText(/기록에서 찾지 못했어요/)).toBeNull();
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
        await screen.findByText("주소의 프로젝트를 기록에서 찾지 못했어요."),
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
      expect(screen.queryByText(/기록에서 찾지 못했어요/)).toBeNull();
      release();

      expect(
        await screen.findByText("주소의 작업을 기록에서 찾지 못했어요."),
      ).toBeDefined();
      expect(
        screen.getByText("주소의 행동을 기록에서 찾지 못했어요."),
      ).toBeDefined();
      await waitFor(() => {
        expect(window.location.search).toBe("");
      });
      expect(
        screen.getByText("주소의 작업을 기록에서 찾지 못했어요."),
      ).toBeDefined();
    });
  });
});
