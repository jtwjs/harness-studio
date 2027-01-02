import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { periodHandlers, samplePeriod } from "@/entities/day/api/period.msw.ts";
import type { PeriodResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  DAY_BEFORE,
  FLOOR_X,
  LAST_DAY,
  SHOP,
  WORKS,
  findDetail,
  findFloor,
  findScreen,
  isDisabled,
  openAt,
  plainText,
  prepareApp,
  press,
  searchValue,
  tabs,
} from "./test/open-app.tsx";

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

prepareApp();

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
      expect(tabs()).toEqual(["타임라인", "작업", "장치"]);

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
      expect(screen.queryByText(/찾지 못했어요/)).toBeNull();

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
      expect(screen.queryByText(/기록에서 찾지 못했어요/)).toBeNull();
    });
  });

  context("답에 없는 작업과 꼴이 틀린 기간이 적힌 주소인 경우", () => {
    it("작업은 주소에서 빼고 알리며, 기간은 하루다", async () => {
      await openAt(`${WORKS}?days=3&day=${LAST_DAY}&work=no-such`);

      expect(
        await screen.findByText("주소의 작업을 기록에서 찾지 못했어요."),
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
      expect(screen.getByText("서버가 기록을 읽지 못했어요.")).toBeDefined();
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

  it("타임라인의 창에서는 게이트의 표시를 읽는 법을 읽는다", async () => {
    await openAt(SHOP);
    await findFloor();
    await press("키 조작 안내");

    const words = plainText(
      await screen.findByRole("dialog", { name: "키 조작" }),
    );
    expect(words).toContain("게이트막힘");
    expect(words).toContain("게이트통과");
    expect(words).toContain("게이트건너뜀·오류");
    expect(words).not.toContain("게이트의막음은아직세지않는다");
  });
});
