import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dayHandlers, sampleDay } from "@/entities/day/api/day.msw.ts";
import { formatClock } from "@/entities/day";
import type { DayResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  DAY_BEFORE,
  LAST_DAY,
  SHOP,
  centeredAt,
  currentName,
  findBlock,
  findBoard,
  findDetail,
  findFloor,
  findStrip,
  laneTexts,
  openAt,
  pickWork,
  plainText,
  prepareApp,
  press,
  pressOnStrip,
  pressStripAt,
  searchValue,
  secondsOf,
} from "./test/open-app.tsx";

const groupText = (name: string) =>
  screen.getByRole("group", { name }).textContent.replaceAll(/\s/g, "");

prepareApp();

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
        "구현행동6훅막힘2",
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

  context("「모든 작업」에서 한 작업의 네모에 올린 경우", () => {
    it("다른 작업의 선만 숨기고, 떠나면 모두 되돌린다", async () => {
      await openAt(
        `${SHOP}?work=all&${centeredAt("list-07")}&span=${String(15 * 60_000)}`,
      );
      const floor = await findFloor();
      const block = await findBlock("list-07");
      if (!block) throw new Error("네모가 없다");
      const linesOf = (isHidden: boolean) =>
        new Set(
          [...floor.querySelectorAll("path")]
            .filter((path) => !path.closest("button"))
            .filter(
              (path) => Boolean(path.closest("[data-faded]")) === isHidden,
            )
            .map(
              (path) =>
                path.closest<SVGElement>("[data-work]")?.dataset.work ??
                "작업 모름",
            ),
        );
      const everyWork = new Set(sampleDay.works.map(({ key }) => key));
      expect(linesOf(false)).toEqual(everyWork);

      await userEvent.hover(block);
      await waitFor(() => {
        expect(linesOf(true)).toEqual(new Set(["work-cart", "work-session"]));
      });
      expect(linesOf(false)).toEqual(new Set(["work-list"]));

      await userEvent.unhover(block);
      await waitFor(() => {
        expect(linesOf(true)).toEqual(new Set());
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
      expect(laneTexts(board)).toContain("단계모름행동20훅막힘2");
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
      expect(plainText(await findDetail())).toContain(secondsOf("list-08"));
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
      expect(plainText(await findDetail())).toContain(secondsOf("list-09"));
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
      "보이는 길이 바꾸기",
      "왼쪽은 돈 시간, 오른쪽은 다음 행동까지",
      "같은 훅에 또 막힘",
      "커밋",
      "PR · 머지",
    ]) {
      expect(text).toContain(word);
    }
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
    expect(await lanes()).toMatch(/구현행동6훅막힘2·위반2( |$)/);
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
