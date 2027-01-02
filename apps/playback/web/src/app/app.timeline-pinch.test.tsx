import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  dayHandlers,
  sampleDay,
  sampleStages,
} from "@/entities/day/api/day.msw.ts";
import type { Check, DayResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
import {
  FLOOR_X,
  LAST_DAY,
  SHOP,
  WORKS,
  centeredAt,
  findBlock,
  findBoard,
  findDetail,
  findFloor,
  findScreen,
  openAt,
  prepareApp,
  searchValue,
} from "./test/open-app.tsx";

const MINUTE_MS = 60_000;
/** 0.15초보다 넉넉히 길다. */
const REST_MS = 400;
/** 2배로 벌리는 데 드는 `deltaY`다. */
const DOUBLE = -100 * Math.LN2;
const MIDDLE_X = FLOOR_X / 2;

const at = (call: string) => Number(centeredAt(call).slice(3));
/** 연 뒤로는 시계가 멈춰, `wait`과 Testing Library가 기다리는 만큼만 간다. */
const openWith = async (call: string, minutes: number, opened = "") => {
  await openAt(
    `${SHOP}?work=all&${centeredAt(call)}&span=${String(minutes * MINUTE_MS)}${opened}`,
  );
  await findFloor();
  stopClock();
};
const stopClock = () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  // Testing Library는 `jest`라는 이름이 있어야 멈춘 시계를 알아본다.
  vi.stubGlobal("jest", {
    advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms),
  });
};
const setupUser = () =>
  userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** 시험 환경에서는 바닥의 왼쪽 끝이 0이다. 브라우저의 기본 동작을 막았으면 참이다. */
const pinch = (target: HTMLElement, deltaY: number, clientX = MIDDLE_X) =>
  !fireEvent.wheel(target, { ctrlKey: true, deltaY, clientX });
/** 손가락은 사건을 잘게 나눠 보낸다. */
const pinchSlowly = (target: HTMLElement, deltaY: number, clientX?: number) => {
  const prevented = Array.from({ length: 5 }, () =>
    pinch(target, deltaY / 5, clientX),
  );

  return prevented.every(Boolean);
};

const shownLength = () =>
  screen
    .getByRole("group", { name: "확대" })
    .textContent.replaceAll(/\s|접은 틈 빼고/g, "");
const spanMinutes = () => Number(searchValue("span")) / MINUTE_MS;
const expectSpan = (minutes: number) =>
  waitFor(() => {
    expect(spanMinutes()).toBeCloseTo(minutes, 1);
  });
const numberOf = (value: string | undefined) => Number.parseFloat(value ?? "0");
/** 브라우저의 기본 동작을 막았으면 참이다. */
const pressWithMeta = async (key: string) => {
  const pressed: KeyboardEvent[] = [];
  const onKeyDown = (event: KeyboardEvent) => pressed.push(event);
  window.addEventListener("keydown", onKeyDown, { capture: true });
  await setupUser().keyboard(`{Meta>}${key}{/Meta}`);
  window.removeEventListener("keydown", onKeyDown, { capture: true });

  return pressed.find((event) => event.key === key)?.defaultPrevented;
};
const findMapWindow = async () => {
  await findFloor();

  return screen.findByRole("slider", { name: "보는 때" });
};
const findMap = () => screen.findByRole("group", { name: "하루의 지도" });
const findTabs = () => screen.findByRole("navigation", { name: "화면" });
/** 바닥의 왼쪽 끝에서 잰 네모의 자리다. */
const blockX = async (call: string) => {
  const block = await findBlock(call);
  if (!block) throw new Error(`${call}의 네모가 없다`);
  const inner = block.querySelector<HTMLElement>("[style*='left']");

  return numberOf(block.style.left) + numberOf(inner?.style.left);
};

/** 시험 환경은 폭을 재지 못해 배수로 본다. */
const stretchOf = (element: Element, floor: HTMLElement): number => {
  if (element === floor) return 1;

  const { transform = "", scale = "" } =
    element instanceof HTMLElement ? element.style : {};
  const stretched = /scaleX\(([^)]+)\)/.exec(transform)?.[1] ?? "1";
  const own = Number(stretched) * (scale === "" ? 1 : Number.parseFloat(scale));

  return element.parentElement
    ? own * stretchOf(element.parentElement, floor)
    : own;
};
const CIRCLE = "동그라미";
const readShapes = (floor: HTMLElement) =>
  [...floor.querySelectorAll("*")].flatMap((element) => {
    const ownText = [...element.childNodes]
      .filter(({ nodeType }) => nodeType === Node.TEXT_NODE)
      .map(({ textContent }) => textContent)
      .join("");
    const name = element.matches("circle") ? CIRCLE : ownText;

    return name === ""
      ? []
      : [
          {
            name,
            isStretched: Math.abs(stretchOf(element, floor) - 1) > 0.001,
          },
        ];
  });
const stretchedNames = (floor: HTMLElement) =>
  readShapes(floor)
    .filter(({ isStretched }) => isStretched)
    .map(({ name }) => name);

const sampleAction = sampleDay.actions.find(({ call }) => call === "list-07");
if (!sampleAction) throw new Error("견본에 list-07이 없다");
/** `list-07`과 같은 행동이 그 뒤에 더 있는 하루다. */
const dayWith = (added: { call: string; afterMs: number }[]): DayResponse => ({
  ...sampleDay,
  actions: [
    ...sampleDay.actions,
    ...added.map(({ call, afterMs }) => ({
      ...sampleAction,
      call,
      startedAt: new Date(at("list-07") + afterMs).toISOString(),
      endedAt: new Date(at("list-07") + afterMs + 1000).toISOString(),
    })),
  ].toSorted(
    (one, other) => Date.parse(one.startedAt) - Date.parse(other.startedAt),
  ),
});
/** 견본의 하루는 틈을 접으면 30분보다 짧다. */
const longDay = dayWith(
  Array.from({ length: 30 }, (_, index) => ({
    call: `list-more-${String(index + 1)}`,
    afterMs: (index + 1) * 3 * MINUTE_MS,
  })),
);

prepareApp();

beforeEach(() => {
  Object.assign(Element.prototype, {
    setPointerCapture: () => {},
    hasPointerCapture: () => true,
    releasePointerCapture: () => {},
  });
});

afterEach(() => {
  vi.useRealTimers();
  for (const name of [
    "setPointerCapture",
    "hasPointerCapture",
    "releasePointerCapture",
  ]) {
    Reflect.deleteProperty(Element.prototype, name);
  }
});

describe("타임라인 바닥의 핀치", () => {
  context("30분을 보다가 네모 위에서 2배로 벌린 경우", () => {
    beforeEach(() => {
      server.use(dayHandlers.day("sample-shop", LAST_DAY, longDay));
    });

    it("보이는 길이가 절반이 되고, 그 네모는 같은 자리에 있고, 브라우저는 확대하지 않는다", async () => {
      await openWith("list-07", 30);
      const floor = await findFloor();
      const handX = await blockX("list-10");
      expect(pinchSlowly(floor, DOUBLE, handX)).toBe(true);

      await expectSpan(15);
      expect(Math.abs((await blockX("list-10")) - handX)).toBeLessThan(1);
    });

    it("멎기 전에는 길이 글과 작은 지도의 창만 바뀌고, 멎으면 주소의 길이가 바뀐다", async () => {
      await openWith("list-07", 30);
      const floor = await findFloor();
      const mapWindow = screen.getByRole("slider", { name: "보는 때" });
      const search = window.location.search;
      const widthX = numberOf(mapWindow.style.width);
      pinchSlowly(floor, DOUBLE);

      expect(shownLength()).toMatch(/^1[45]분/);
      expect(numberOf(mapWindow.style.width)).toBeLessThan(widthX);
      expect(window.location.search).toBe(search);
      await expectSpan(15);
    });
  });

  context.each([
    { way: "2배로 벌리는", deltaY: DOUBLE, stretch: 2 },
    { way: "절반으로 오므리는", deltaY: -DOUBLE, stretch: 0.5 },
  ])("$way 중인 경우", ({ deltaY, stretch }) => {
    it("네모는 늘이거나 줄여도 글자와 동그라미는 제 폭이고, 멎으면 되돌린 값이 남지 않는다", async () => {
      await openWith("list-07", 2);
      const floor = await findFloor();
      const block = await findBlock("list-07");
      if (!block) throw new Error("네모가 없다");
      const search = window.location.search;
      pinchSlowly(floor, deltaY);

      expect(stretchOf(block, floor)).toBeCloseTo(stretch);
      expect(readShapes(floor).map(({ name }) => name)).toEqual(
        expect.arrayContaining(["filter.ts", CIRCLE, "지시"]),
      );
      expect(stretchedNames(floor)).toEqual([]);
      expect(window.location.search).toBe(search);

      await expectSpan(2 / stretch);
      expect(stretchedNames(floor)).toEqual([]);
      expect(
        [...floor.querySelectorAll<HTMLElement>("[style]")].filter(
          ({ style }) => style.scale !== "",
        ),
      ).toEqual([]);
    });
  });

  context(
    "PR을 만들고 다른 날로 이어진, 지금 도는 작업의 끝을 벌리는 중인 경우",
    () => {
      it("PR의 표시와 이어진 날의 글, 「도는 중」도 제 폭이다", async () => {
        const running = {
          ...sampleDay,
          works: sampleDay.works.map((work) => ({
            ...work,
            running: work.key === "work-cart",
          })),
          actions: sampleDay.actions.map((action) =>
            action.call === "cart-07"
              ? { ...action, made: ["pr" as const] }
              : action,
          ),
        };
        server.use(
          dayHandlers.day("sample-shop", LAST_DAY, running),
          dayHandlers.workStages("sample-shop", "work-cart", sampleStages),
        );
        await openAt(
          `${SHOP}?work=work-cart&${centeredAt("cart-08")}&span=${String(5 * MINUTE_MS)}`,
        );
        const floor = await findFloor();
        await within(floor).findByText("에 이어짐");
        stopClock();
        pinchSlowly(floor, DOUBLE);

        expect(readShapes(floor).map(({ name }) => name)).toEqual(
          expect.arrayContaining(["도는 중", "에 이어짐", "PR 만듦"]),
        );
        expect(stretchedNames(floor)).toEqual([]);
      });
    },
  );

  context.each([
    { way: "벌리는", deltaY: DOUBLE },
    { way: "오므리는", deltaY: -DOUBLE },
  ])("게이트의 표시가 있는 바닥을 $way 중인 경우", ({ deltaY }) => {
    const gate = (
      outcome: Check["outcome"],
      name: string,
      afterMs: number,
    ): Check => ({
      source: "gate",
      name,
      outcome,
      reason: null,
      at: new Date(at("list-07") + afterMs).toISOString(),
      call: "list-07",
    });

    it.each<[string, Check[], string]>([
      ["통과 통과", [gate("passed", "통과", 5000)], "통과"],
      ["건너뜀 건너뜀", [gate("skipped", "건너뜀", 5000)], "건너뜀"],
      ["막힘 막힘", [gate("blocked", "막힘", 5000)], "막힘"],
      [
        "묶음 막힘 2번",
        [gate("blocked", "묶음", 5000), gate("blocked", "묶음", 5100)],
        "2",
      ],
    ])("「%s」의 네모와 글은 제 폭이다", async (label, checks, text) => {
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          // 윗줄의 네모가 이름의 자리를 가리지 않게 한다.
          actions: sampleDay.actions.filter(({ work }) => work === "work-list"),
          checks,
        }),
      );
      await openWith("list-07", 2);
      const floor = await findFloor();
      const block = await findBlock("list-07");
      pinchSlowly(floor, deltaY);
      if (!block) throw new Error("네모가 없다");
      expect(stretchOf(block, floor)).not.toBeCloseTo(1);

      const mark = within(floor).getByRole("button", { name: label });
      expect(mark.querySelector("svg")).not.toBeNull();
      expect(mark.textContent).toBe(text);
      for (const part of [mark, ...mark.querySelectorAll("*")]) {
        expect(stretchOf(part, floor)).toBeCloseTo(1);
      }
      expect(stretchedNames(floor)).toEqual([]);
    });
  });

  context("가장 좁게 보고 있는 경우", () => {
    it("더 벌려도 브라우저는 확대하지 않는다", async () => {
      await openWith("list-07", 1);

      expect(pinchSlowly(await findFloor(), DOUBLE)).toBe(true);
    });
  });

  context("Ctrl을 누르지 않고 구른 경우", () => {
    it("옆으로는 때를 옮기고 위아래로는 칸이 구르게 두며, 길이는 그대로다", async () => {
      await openWith("list-07", 5);
      const floor = await findFloor();
      fireEvent.wheel(floor, { deltaX: 100 });

      await waitFor(() => {
        expect(Number(searchValue("at"))).toBe(at("list-07") + 30_000);
      });
      expect(fireEvent.wheel(floor, { deltaY: 100 })).toBe(true);
      await wait(REST_MS);
      expect(Number(searchValue("at"))).toBe(at("list-07") + 30_000);
      expect(spanMinutes()).toBe(5);
    });
  });

  context("Ctrl을 누르고 마우스 휠을 한 칸 크게 굴린 경우", () => {
    it.each([
      ["벌리면 절반까지만 줄인다", 10, -240, 5],
      ["오므리면 2배까지만 늘린다", 5, 240, 10],
    ])("%s", async (_, minutes, deltaY, expected) => {
      await openWith("list-07", minutes);
      expect(pinch(await findFloor(), deltaY)).toBe(true);

      await expectSpan(expected);
    });
  });

  context("아직 멎지 않았는데 네모를 누른 경우", () => {
    it("누르고 있는 동안은 그 네모를 두고, 손을 떼면 상세를 열고 바뀐 길이를 주소에 담는다", async () => {
      await openWith("list-07", 5);
      const block = await findBlock("list-07");
      if (!block) throw new Error("네모가 없다");
      const user = setupUser();
      pinchSlowly(await findFloor(), DOUBLE);
      await user.pointer({
        keys: "[MouseLeft>]",
        target: block,
        coords: { clientX: MIDDLE_X, clientY: 300 },
      });
      await wait(REST_MS);
      expect(block.isConnected).toBe(true);
      expect(spanMinutes()).toBe(5);
      await user.pointer({ keys: "[/MouseLeft]" });

      expect(await findDetail()).toBeDefined();
      expect(searchValue("action")).toBe("list-07");
      await expectSpan(2.5);
    });
  });

  context("아직 멎지 않았는데 바닥을 끈 경우", () => {
    it("바뀐 길이에서 때를 옮기고, 길이는 되돌아가지 않는다", async () => {
      await openWith("list-07", 5);
      const floor = await findFloor();
      const user = setupUser();
      pinchSlowly(floor, DOUBLE);
      await user.pointer([
        {
          keys: "[MouseLeft>]",
          target: floor,
          coords: { clientX: 500, clientY: 300 },
        },
        { coords: { clientX: 550, clientY: 300 } },
        { coords: { clientX: 600, clientY: 300 } },
        { keys: "[/MouseLeft]" },
      ]);

      await waitFor(() => {
        expect(Number(searchValue("at"))).toBeCloseTo(
          at("list-07") - 15_000,
          -2,
        );
      });
      await wait(REST_MS);
      expect(spanMinutes()).toBeCloseTo(2.5, 1);
      expect(shownLength()).toMatch(/^2분/);
    });
  });

  context("바닥을 끄는 중에 핀치 사건이 온 경우", () => {
    it("길이는 그대로이고 브라우저도 확대하지 않는다", async () => {
      await openWith("list-07", 5);
      const floor = await findFloor();
      const user = setupUser();
      await user.pointer([
        {
          keys: "[MouseLeft>]",
          target: floor,
          coords: { clientX: 500, clientY: 300 },
        },
        { coords: { clientX: 600, clientY: 300 } },
      ]);
      expect(pinchSlowly(floor, DOUBLE)).toBe(true);
      expect(shownLength()).toBe("5분");
      await user.pointer({ keys: "[/MouseLeft]" });

      await waitFor(() => {
        expect(Number(searchValue("at"))).toBe(at("list-07") - 30_000);
      });
      expect(spanMinutes()).toBe(5);
    });
  });

  context("아직 멎지 않았는데 좁게 보기를 누른 경우", () => {
    it("핀치로 바뀐 길이에서 한 눈금 줄고, 그 뒤에는 바뀌지 않는다", async () => {
      await openWith("list-07", 10);
      pinchSlowly(await findFloor(), DOUBLE);
      await setupUser().click(
        screen.getByRole("button", { name: "좁게 보기" }),
      );

      await expectSpan(2);
      await wait(1000);
      expect(spanMinutes()).toBe(2);
      expect(shownLength()).toBe("2분");
    });
  });

  context("아직 멎지 않았는데 새 행동이 든 하루가 온 경우", () => {
    const keepPinchingUntilDrawn = async (
      floor: HTMLElement,
      call: string,
      handX: number,
    ) => {
      while (!(await findBlock(call))) {
        pinch(floor, -0.0001, handX);
        await wait(20);
      }
    };
    const openGrowing = async (
      [before, after]: [DayResponse, DayResponse],
      minutes: number,
    ) => {
      let answer = before;
      server.use(
        dayHandlers.changingDay("sample-shop", LAST_DAY, () => answer),
      );
      await openWith("list-07", minutes);
      const floor = await findFloor();
      await waitFor(() => {
        expect(FakeEventSource.live).toHaveLength(1);
      });
      act(() => FakeEventSource.live[0]?.connect());
      const grow = () => {
        answer = after;
        act(() =>
          FakeEventSource.live[0]?.send(
            JSON.stringify({ projects: ["sample-shop"], listChanged: false }),
          ),
        );
      };

      return { floor, grow };
    };

    it("새 네모를 더하고, 손가락 자리의 네모와 보이는 길이는 그대로다", async () => {
      const { floor, grow } = await openGrowing(
        [sampleDay, dayWith([{ call: "list-new", afterMs: 20_000 }])],
        10,
      );
      const search = window.location.search;
      const handX = await blockX("list-07");
      pinchSlowly(floor, DOUBLE, handX);
      grow();
      await keepPinchingUntilDrawn(floor, "list-new", handX);
      expect(shownLength()).toMatch(/^[45]분/);
      expect(window.location.search).toBe(search);
      expect(readShapes(floor).map(({ name }) => name)).toContain(CIRCLE);
      expect(stretchedNames(floor)).toEqual([]);

      await expectSpan(5);
      expect(Math.abs((await blockX("list-07")) - handX)).toBeLessThan(1);
      expect(await findBlock("list-new")).toBeDefined();
    });

    it("새 행동이 접은 틈을 나눠도, 그대로 멎으면 손가락 자리의 네모는 그대로다", async () => {
      const far = { call: "list-far", afterMs: 120 * MINUTE_MS };
      const { floor, grow } = await openGrowing(
        [
          dayWith([far]),
          dayWith([{ call: "list-new", afterMs: 75 * MINUTE_MS }, far]),
        ],
        20,
      );
      const handX = await blockX("list-far");
      pinch(floor, -10, handX);
      grow();
      await keepPinchingUntilDrawn(floor, "list-new", handX);

      await waitFor(() => {
        expect(spanMinutes()).toBeLessThan(19);
      });
      expect(Math.abs((await blockX("list-far")) - handX)).toBeLessThan(1);
    });
  });
});

describe("작은 지도의 핀치", () => {
  const sidesOf = ({ style }: HTMLElement) => {
    const leftX = numberOf(style.left);

    return { leftX, rightX: leftX + numberOf(style.width) };
  };
  const middleOf = (mapWindow: HTMLElement) => {
    const { leftX, rightX } = sidesOf(mapWindow);

    return (leftX + rightX) / 2;
  };

  context("창 안에서 2배로 벌린 경우", () => {
    it("바닥의 보이는 길이가 절반이 되고, 손가락이 가리킨 때는 바닥의 그 자리에 있고, 브라우저는 확대하지 않는다", async () => {
      await openWith("list-07", 5);
      const mapWindow = await findMapWindow();
      const beforeX = await blockX("list-07");
      expect(pinchSlowly(mapWindow, DOUBLE, middleOf(mapWindow))).toBe(true);

      await expectSpan(2.5);
      expect(Math.abs((await blockX("list-07")) - beforeX)).toBeLessThan(1);
    });
  });

  context("창 안에서 Ctrl을 누르고 마우스 휠을 한 칸 굴린 경우", () => {
    it("핀치처럼 보이는 길이를 바꾸고 브라우저는 확대하지 않는다", async () => {
      await openWith("list-07", 10);
      const mapWindow = await findMapWindow();
      expect(pinch(mapWindow, -240, middleOf(mapWindow))).toBe(true);

      await expectSpan(5);
    });
  });

  context("핀치하는 동안 창이 좁아져 손가락이 창 밖이 된 경우", () => {
    it("멎을 때까지 이어서 받고 브라우저는 확대하지 않는다", async () => {
      await openWith("list-07", 10);
      const mapWindow = await findMapWindow();
      const handX = sidesOf(mapWindow).rightX - 1;
      expect(pinch(mapWindow, DOUBLE, handX)).toBe(true);
      expect(pinch(await findMap(), DOUBLE, handX)).toBe(true);

      await expectSpan(2.5);
    });
  });

  context("창 밖에서 2배로 벌린 경우", () => {
    it.each([
      { side: "leftX", handX: (x: number) => x / 2 },
      { side: "rightX", handX: (x: number) => (x + FLOOR_X) / 2 },
    ] as const)(
      "보이는 길이가 절반이 되고, 손가락 쪽의 끝($side)은 그대로이고, 브라우저는 확대하지 않는다",
      async ({ side, handX }) => {
        await openWith("list-07", 10);
        const mapWindow = await findMapWindow();
        const edgeX = sidesOf(mapWindow)[side];
        expect(pinchSlowly(await findMap(), DOUBLE, handX(edgeX))).toBe(true);

        await expectSpan(5);
        expect(Math.abs(sidesOf(mapWindow)[side] - edgeX)).toBeLessThan(1);
      },
    );
  });

  context("창이 가장 좁은 폭으로 그려졌는데 가장자리에서 오므린 경우", () => {
    /** 1분의 폭이 지도에서 가장 좁은 창보다 좁아지는 길이다. */
    const fiveHours = dayWith(
      Array.from({ length: 600 }, (_, index) => ({
        call: `list-more-${String(index + 1)}`,
        afterMs: (index + 1) * 30_000,
      })),
    );

    it.each(["leftX", "rightX"] as const)(
      "바닥에 보이던 때가 바닥에 남고 브라우저는 확대하지 않는다 (%s)",
      async (side) => {
        server.use(dayHandlers.day("sample-shop", LAST_DAY, fiveHours));
        await openWith("list-07", 1);
        const mapWindow = await findMapWindow();
        expect(mapWindow.style.width).toBe("8px");
        expect(pinch(mapWindow, -DOUBLE, sidesOf(mapWindow)[side])).toBe(true);

        await expectSpan(2);
        const x = await blockX("list-07");
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(FLOOR_X);
      },
    );
  });
});

describe("타임라인의 확대 키", () => {
  const DETAIL = "&action=list-07";

  context.each([
    { place: "바닥에", find: findFloor },
    { place: "작은 지도의 창에", find: findMapWindow },
    { place: "네모에", find: () => findBlock("list-07") },
    {
      place: "확대 단추에",
      find: () => screen.findByRole("button", { name: "좁게 보기" }),
    },
    {
      place: "탭에",
      find: async () =>
        within(await findTabs()).getByRole("link", { name: "작업" }),
    },
    {
      place: "상세의 닫기 단추에",
      opened: DETAIL,
      find: async () =>
        within(await findDetail()).getByRole("button", { name: /닫기/ }),
    },
    { place: "아무 데도 안", find: () => Promise.resolve(document.body) },
  ])("초점을 $place 둔 경우", ({ find, opened }) => {
    it("Cmd와 + −로 막대의 한 눈금씩 바꾸고, Cmd와 0은 브라우저에 남긴다", async () => {
      await openWith("list-07", 5, opened);
      const target = await find();
      act(() => target?.focus());
      expect(await pressWithMeta("+")).toBe(true);
      await expectSpan(2);
      expect(await pressWithMeta("=")).toBe(true);
      await expectSpan(1);
      expect(await pressWithMeta("-")).toBe(true);
      await expectSpan(2);
      expect(`at=${searchValue("at")}`).toBe(centeredAt("list-07"));

      expect(await pressWithMeta("0")).toBe(false);
      await wait(50);
      expect(spanMinutes()).toBe(2);
    });
  });

  context("가장 좁게 보고 있는 경우", () => {
    it("Cmd와 +를 눌러도 길이는 그대로이고 브라우저도 확대하지 않는다", async () => {
      await openWith("list-07", 1);
      const floor = await findFloor();
      act(() => floor.focus());
      expect(await pressWithMeta("+")).toBe(true);
      await wait(50);

      expect(spanMinutes()).toBe(1);
    });
  });

  context("핀치가 아직 멎지 않은 경우", () => {
    it("Cmd와 +를 누르면 핀치로 바뀐 길이에서 한 눈금 줄고, 그 뒤에는 바뀌지 않는다", async () => {
      await openWith("list-07", 10);
      const floor = await findFloor();
      act(() => floor.focus());
      pinchSlowly(floor, DOUBLE);
      await pressWithMeta("+");

      await expectSpan(2);
      await wait(REST_MS);
      expect(spanMinutes()).toBe(2);
    });
  });
});

describe("타임라인 화면의 브라우저 확대", () => {
  const PLACES = [
    {
      place: "단계 이름 칸",
      find: async () =>
        within(await findBoard())
          .getAllByRole("listitem")
          .at(1),
    },
    {
      place: "시각 줄",
      find: async () =>
        within(await findBoard())
          .getAllByText(/^\d\d:\d\d$/)
          .at(0),
    },
    {
      place: "확대 줄",
      find: () => screen.findByRole("group", { name: "확대" }),
    },
    { place: "탭 줄", find: findTabs },
    {
      place: "프로젝트 줄",
      find: () => screen.findByRole("navigation", { name: "프로젝트" }),
    },
    { place: "상세", find: findDetail },
  ];
  const openPlace = async (find: () => Promise<HTMLElement | undefined>) => {
    await openWith("list-07", 5, "&action=list-07");
    const target = await find();
    if (!target) throw new Error("핀치할 자리가 없다");

    return target;
  };

  context.each(PLACES)("$place에서 핀치한 경우", ({ find }) => {
    it("확대하지 않고, 보이는 길이도 그대로다", async () => {
      const target = await openPlace(find);
      expect(pinchSlowly(target, DOUBLE, 1)).toBe(true);
      await wait(REST_MS);

      expect(spanMinutes()).toBe(5);
    });
  });

  context.each([...PLACES, { place: "작은 지도", find: findMap }])(
    "$place에서 Ctrl 없이 구른 경우",
    ({ find }) => {
      it("구르게 둔다", async () => {
        const target = await openPlace(find);

        expect(fireEvent.wheel(target, { deltaY: 100 })).toBe(true);
        expect(fireEvent.wheel(target, { deltaX: 100 })).toBe(true);
      });
    },
  );

  context("하루를 받는 중인 경우", () => {
    it("핀치해도 Cmd와 +를 눌러도 확대하지 않는다", async () => {
      server.use(dayHandlers.silentDay("sample-shop", LAST_DAY));
      await openAt(SHOP);
      await findScreen("sample-shop");
      stopClock();

      expect(pinchSlowly(await findTabs(), DOUBLE)).toBe(true);
      expect(await pressWithMeta("+")).toBe(true);
    });
  });

  context("[작업]으로 옮긴 경우", () => {
    it("핀치와 Cmd와 +를 브라우저에 남긴다", async () => {
      await openWith("list-07", 5);
      await setupUser().click(
        within(await findTabs()).getByRole("link", { name: "작업" }),
      );
      await waitFor(() => {
        expect(window.location.pathname).toBe(WORKS);
      });

      await screen.findByRole("group", { name: "기간" });

      expect(pinch(await findTabs(), DOUBLE)).toBe(false);
      expect(await pressWithMeta("+")).toBe(false);
    });
  });
});
