import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { dayHandlers, sampleDay } from "@/entities/day/api/day.msw.ts";
import { formatClockSeconds } from "@/entities/day";
import type { Check } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  LAST_DAY,
  SHOP,
  centeredAt,
  findBoard,
  findDetail,
  findFloor,
  laneTexts,
  openAt,
  plainText,
  prepareApp,
} from "./test/open-app.tsx";

/** `call`의 행동이 시작하고 `afterMs`가 지난 때에 돈 게이트다. */
const check = (
  call: string,
  { afterMs = 0, ...over }: Partial<Check> & { afterMs?: number } = {},
): Check => ({
  source: "gate",
  name: "tests-pass",
  outcome: "passed",
  reason: null,
  at: new Date(Number(centeredAt(call).slice(3)) + afterMs).toISOString(),
  call,
  ...over,
});
const serveChecks = (checks: Check[]) =>
  server.use(
    dayHandlers.day("sample-shop", LAST_DAY, { ...sampleDay, checks }),
  );
const unlinked = (outcome: Check["outcome"]) =>
  check("list-08", { outcome, call: null });
const passes = Array.from({ length: 9 }, (_, index) =>
  check("list-07", { afterMs: index * 100 }),
);

prepareApp();

describe("단계 칸의 게이트 수", () => {
  const implementLane = async () =>
    laneTexts(await findBoard()).find((text) => text.startsWith("구현"));

  context("통과 아홉과 막힘 하나가 바짝 붙어 돈 경우", () => {
    it("바닥에 안 그린 통과까지 센다", async () => {
      serveChecks([
        ...passes,
        check("list-07", { afterMs: 900, outcome: "blocked" }),
      ]);
      await openAt(SHOP);
      await findFloor();

      expect(await implementLane()).toBe("구현행동6훅막힘2게이트10·막힘1");
    });
  });

  context("막힌 게이트가 없는 경우", () => {
    it("돈 수만 쓴다", async () => {
      serveChecks(passes);
      await openAt(SHOP);
      await findFloor();

      expect(await implementLane()).toBe("구현행동6훅막힘2게이트9");
    });
  });
});

describe("그날의 게이트 막음", () => {
  const findCount = () => screen.findByRole("group", { name: "게이트 막음" });
  const readTip = async () => {
    await userEvent.hover(await findCount());

    return (await screen.findByRole("tooltip")).textContent;
  };

  context("부른 행동을 못 찾은 게이트가 둘이고 하나는 막힘인 경우", () => {
    it("고른 작업의 수와 그날의 수를 나눠 쓰고, 못 찾은 수를 풍선에 쓴다", async () => {
      serveChecks([
        check("list-07", { outcome: "blocked" }),
        unlinked("passed"),
        unlinked("blocked"),
      ]);
      await openAt(SHOP);
      await findFloor();

      expect(plainText(await findCount())).toBe("게이트막음1/2");
      expect(await readTip()).toContain("부른 행동을 못 찾음 2번 · 막힘 1번");
    });
  });

  context("못 찾은 게이트에 막힘이 없는 경우", () => {
    it("막힘의 수를 쓰지 않는다", async () => {
      serveChecks([unlinked("passed")]);
      await openAt(SHOP);
      await findFloor();

      expect(await readTip()).toMatch(/부른 행동을 못 찾음 1번(?! · 막힘)/);
    });
  });

  context("모든 게이트의 부른 행동을 찾은 경우", () => {
    it("못 찾았다는 글을 두지 않는다", async () => {
      serveChecks(passes);
      await openAt(SHOP);
      await findFloor();

      expect(plainText(await findCount())).toBe("게이트막음0/0");
      expect(await readTip()).not.toContain("못 찾음");
    });
  });
});

describe("바닥의 게이트 표시", () => {
  const MINUTE_MS = 60_000;
  /** 윗줄의 네모가 이름의 자리를 가리지 않게 작업 하나의 행동만 둔다. */
  const openWith = async (checks: Check[], minutes = 2, call = "list-07") => {
    server.use(
      dayHandlers.day("sample-shop", LAST_DAY, {
        ...sampleDay,
        actions: sampleDay.actions.filter(({ work }) => work === "work-list"),
        checks,
      }),
    );
    await openAt(
      `${SHOP}?work=work-list&${centeredAt(call)}&span=${String(minutes * MINUTE_MS)}`,
    );

    return findFloor();
  };
  const readTip = async (mark: HTMLElement) => {
    await userEvent.hover(mark);

    return (await screen.findByRole("tooltip")).textContent;
  };

  context("결과가 다른 게이트가 서로 떨어져 있는 경우", () => {
    it("저마다 이름과 결과로 읽히고, 이름을 옆에 쓴다", async () => {
      const floor = await openWith(
        [
          check("list-06", { name: "gate", outcome: "blocked" }),
          check("list-06", { afterMs: 32_000 }),
          check("list-07", {
            afterMs: 8_000,
            name: "local-verify",
            outcome: "skipped",
          }),
          check("list-07", {
            afterMs: 45_000,
            name: "tests-unchanged",
            outcome: "error",
          }),
        ],
        5,
      );

      for (const [name, outcome] of [
        ["시작 준비", "막힘"],
        ["테스트 실행", "통과"],
        ["올리기 전 검증", "건너뜀"],
        ["테스트 보존", "오류"],
      ]) {
        const mark = within(floor).getByRole("button", {
          name: `${name} ${outcome}`,
        });
        expect(plainText(mark)).toBe(name?.replaceAll(" ", ""));
      }
    });
  });

  context("부른 행동을 찾은 막힘에 커서를 올린 경우", () => {
    it("이름 · 까닭 · 때와, 단계와 행동의 이름을 추정과 같이 보인다", async () => {
      const blocked = check("list-07", {
        afterMs: 5000,
        outcome: "blocked",
        reason: "failed",
      });
      const floor = await openWith([blocked]);
      const tip = await readTip(
        within(floor).getByRole("button", { name: "테스트 실행 막힘" }),
      );

      for (const words of [
        "테스트 실행 막힘",
        "테스트가 실패했다",
        formatClockSeconds(Date.parse(blocked.at)),
        "구현",
        "고치기 filter.ts",
        "추정",
      ]) {
        expect(tip).toContain(words);
      }
    });

    it.each<[string, Partial<Check>, string]>([
      ["까닭이 비었으면 없다고", { outcome: "blocked" }, "까닭이 기록에 없음"],
      [
        "모르는 까닭이면 기록의 낱말을",
        { outcome: "blocked", reason: "<b>odd</b>" },
        "<b>odd</b>",
      ],
      ["오류면 검사하지 못했다고", { outcome: "error" }, "검사하지 못했다"],
    ])("%s 보인다", async (_, over, words) => {
      const floor = await openWith([check("list-07", over)]);
      const mark = within(floor).getByRole("button", { name: /^테스트 실행/ });

      expect(await readTip(mark)).toContain(words);
    });
  });

  context("훅 막힘과 게이트 막힘이 같은 행동에 있는 경우", () => {
    it.each([1, 5, 30])(
      "%s분을 보일 때 어느 표시를 눌러도 그 행동의 상세를 연다",
      async (minutes) => {
        const floor = await openWith(
          [check("list-08", { outcome: "blocked" })],
          minutes,
          "list-08",
        );
        for (const name of [/^테스트 실행 막힘/, /^sample-commit-guard/]) {
          const [mark] = within(floor).getAllByRole("button", { name });
          if (!mark) throw new Error("표시가 없다");
          await userEvent.click(mark);
          const detail = await findDetail();

          expect(plainText(detail)).toContain("막힘의이어짐");
          await userEvent.click(
            within(detail).getByRole("button", { name: /닫기/ }),
          );
        }
      },
    );
  });

  context("막힘에 통과 아홉이 바짝 붙은 경우", () => {
    it("막힘만 그린다", async () => {
      const floor = await openWith([
        ...passes,
        check("list-07", { afterMs: 900, outcome: "blocked" }),
      ]);

      expect(
        within(floor)
          .getAllByRole("button", { name: /^테스트 실행/ })
          .map((mark) => mark.getAttribute("aria-label")),
      ).toEqual(["테스트 실행 막힘"]);
    });
  });

  context("막힘의 이름이 있는 자리에서 통과가 돈 경우", () => {
    it.each<[string, string, string, Check[]]>([
      ["훅 막힘", "sample-commit-guard", "list-08", []],
      [
        "게이트 막힘",
        "시작 준비",
        "list-07",
        [check("list-07", { name: "gate", outcome: "blocked" })],
      ],
    ])(
      "%s의 이름을 두고 통과를 그리지 않는다",
      async (_, name, call, stops) => {
        const floor = within(
          await openWith([...stops, check(call, { afterMs: 6_000 })], 2, call),
        );

        expect(floor.getByText(name)).toBeDefined();
        expect(
          floor.queryByRole("button", { name: "테스트 실행 통과" }),
        ).toBeNull();
      },
    );
  });

  context("이름이 다른 막힘이 한데 묶인 경우", () => {
    it("수를 쓰고, 이름마다의 수로 읽히고, 누르면 마지막 행동을 연다", async () => {
      const floor = await openWith(
        [
          check("list-06", { afterMs: 58_000, outcome: "blocked" }),
          check("list-06", { afterMs: 59_000, outcome: "blocked" }),
          check("list-07", { name: "gate", outcome: "blocked" }),
        ],
        5,
      );
      const mark = within(floor).getByRole("button", {
        name: "테스트 실행 막힘 2번 · 시작 준비 막힘",
      });
      expect(plainText(mark)).toBe("3");
      await userEvent.click(mark);

      expect(plainText(await findDetail())).toContain("filter.ts");
    });
  });

  context("부른 행동을 못 찾은 경우", () => {
    it("그리지 않는다", async () => {
      const floor = await openWith([unlinked("blocked"), unlinked("passed")]);

      expect(
        within(floor).queryByRole("button", { name: /^테스트 실행/ }),
      ).toBeNull();
    });
  });
});

describe("고른 행동이 부른 게이트", () => {
  const TITLE = "부른 게이트 (추정)";
  const openDetail = async (call: string) => {
    await openAt(`${SHOP}?work=work-list&${centeredAt(call)}&action=${call}`);

    return findDetail();
  };

  context("통과와 막힘이 바짝 붙어 돈 경우", () => {
    it("바닥에 안 그린 통과까지 때의 차례로 이름 · 결과 · 까닭을 적는다", async () => {
      const pass = check("list-07", { afterMs: 1000, name: "tests-unchanged" });
      const blocked = check("list-07", {
        afterMs: 2000,
        outcome: "blocked",
        reason: "failed",
      });
      serveChecks([pass, blocked, check("list-06")]);
      const list = within(await openDetail("list-07")).getByRole("list", {
        name: TITLE,
      });

      expect(within(list).getAllByRole("listitem").map(plainText)).toEqual([
        `${formatClockSeconds(Date.parse(pass.at))}테스트보존통과`,
        `${formatClockSeconds(Date.parse(blocked.at))}테스트실행막힘테스트가실패했다`,
      ]);
    });
  });

  context("부른 게이트가 없는 경우", () => {
    it("칸을 두지 않는다", async () => {
      serveChecks([check("list-06")]);

      expect(
        within(await openDetail("list-07")).queryByRole("list", {
          name: TITLE,
        }),
      ).toBeNull();
    });
  });
});
