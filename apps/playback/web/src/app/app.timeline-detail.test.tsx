import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  dayHandlers,
  sampleDay,
  sampleStages,
} from "@/entities/day/api/day.msw.ts";
import { formatClock, formatClockSeconds, formatMoment } from "@/entities/day";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type {
  ActionSourceResponse,
  DayResponse,
  WorkStagesResponse,
} from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  DAY_BEFORE,
  LAST_DAY,
  SHOP,
  againSource,
  centeredAt,
  command,
  currentName,
  findBlock,
  findBoard,
  findDetail,
  filterEdit,
  findFloor,
  firstSource,
  openAt,
  pickWork,
  piece,
  plainText,
  prepareApp,
  press,
  searchValue,
  secondsOf,
  stripText,
} from "./test/open-app.tsx";

type HookBlock = DayResponse["actions"][number]["blocks"][number];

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

const openDetail = async (call: string) => {
  cleanup();
  await openAt(`${SHOP}?work=all&action=${call}`);
  const detail = await findDetail();
  await within(detail).findByRole("button", { name: "닫기" });

  return detail;
};

const toolInput = (tool: string, input: string) => ({
  tool,
  kind: "input" as const,
  path: null,
  input: piece(input),
});

const serveAction = (
  call: string,
  action: ActionSourceResponse["action"],
  words: Partial<Pick<ActionSourceResponse, "description" | "speech">> = {},
) =>
  server.use(
    dayHandlers.actionSource({
      call,
      action,
      description: null,
      speech: null,
      ...words,
    }),
  );

const findTitle = (detail: HTMLElement, name: string) =>
  within(detail).findByRole("heading", { level: 2, name });

const isExpanded = (button: HTMLElement) =>
  button.getAttribute("aria-expanded") === "true";

type StageStart = WorkStagesResponse["starts"][number];

const startOf = (
  stage: StageStart["stage"],
  startMs: number,
  {
    todo = "할 일 없음",
    why = "이유 없음",
  }: Partial<Pick<StageStart, "todo" | "why">> = {},
): StageStart => ({ stage, at: new Date(startMs).toISOString(), todo, why });

const listMs = (call: string) => Number(centeredAt(call).slice(3));

const serveStarts = (starts: StageStart[]) =>
  server.use(
    dayHandlers.workStages("sample-shop", "work-list", {
      ...sampleStages,
      work: "work-list",
      starts,
    }),
  );

const findReason = (detail: HTMLElement) =>
  within(detail).findByRole("region", { name: "왜" });

const expectReason = async (detail: HTMLElement, pattern: RegExp) => {
  const reason = await findReason(detail);
  await waitFor(() => {
    expect(plainText(reason)).toMatch(pattern);
  });
};

prepareApp();

describe("고른 행동의 상세", () => {
  context("네모를 누른 경우", () => {
    it("행동의 값을 보이고, 닫으면 보던 때를 두고 초점이 타임라인의 그 행동으로 돌아간다", async () => {
      await openAt(SHOP);
      const board = await findBoard();
      const block = await within(board).findByRole("button", {
        name: /^고치기 filter\.ts/,
      });
      await userEvent.click(block);

      const detail = await findDetail();
      await findTitle(detail, "고치기 · filter.ts");
      await within(detail).findByRole("button", { name: "고친 내용 보기" });
      const text = plainText(detail);
      expect(text).toMatch(
        new RegExp(
          [
            "고치기·filter\\.ts",
            "고치기",
            secondsOf("list-07"),
            "돈시간9초",
            "구현",
            "다음행동까지11초",
            "작업목록에거르기더하기",
            "단계의근거훅기록에적힌단계.*추정",
            "고친내용보기",
          ].join(".*"),
        ),
      );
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
    const openAwayFrom = async (awayMs: number) => {
      const resizeTo = stubWidths();
      await openAt(`${SHOP}?work=all&at=${pickedMs + awayMs}&span=${WIDE_MS}`);
      await findFloor();

      return resizeTo;
    };
    const selectAndNarrow = async (
      awayMs: number,
      resizeTo: (width: number) => void,
    ) => {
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
        await selectAndNarrow(awayMs, await openAwayFrom(awayMs));

        const movedMs = Number(searchValue("at")) - pickedMs;
        expect(Math.abs(movedMs)).toBeLessThan(NARROW_HALF_MS);
        expect(Math.sign(movedMs)).toBe(Math.sign(awayMs));
        expect(searchValue("action")).toBe("list-07");
      },
    );

    it("고른 행동이 그대로 보이면 보던 때를 둔다", async () => {
      await selectAndNarrow(30_000, await openAwayFrom(30_000));

      expect(searchValue("at")).toBe(String(pickedMs + 30_000));
    });

    it("보던 때를 그대로 두고 작업을 바꾼 뒤에도 고른 행동이 보인다", async () => {
      const resizeTo = await openAwayFrom(130_000);
      await pickWork(/^목록에 거르기 더하기/);
      await selectAndNarrow(130_000, resizeTo);

      const movedMs = Number(searchValue("at")) - pickedMs;
      expect(Math.abs(movedMs)).toBeLessThan(NARROW_HALF_MS);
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
      expect(running).toMatch(/돈시간끝을모름.*50초추정.*작업shop-cart-total/);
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

  context("설명이 있는 명령인 경우", () => {
    it("설명을 제목으로 보이고 원문은 접어 두며, 누르면 편다", async () => {
      serveAction("list-10", command("sample save filter.ts --dry"), {
        description: "Check which files will be saved",
      });
      const detail = await openDetail("list-10");
      await findTitle(detail, "Check which files will be saved");
      const open = await within(detail).findByRole("button", {
        name: "명령 보기",
      });
      expect(isExpanded(open)).toBe(false);
      expect(
        within(detail).queryByText("sample save filter.ts --dry"),
      ).toBeNull();
      await userEvent.click(open);

      expect(
        within(detail).getByText("sample save filter.ts --dry"),
      ).toBeDefined();
      expect(
        isExpanded(within(detail).getByRole("button", { name: "명령 접기" })),
      ).toBe(true);
    });
  });

  context("명령의 설명이 아직 오지 않은 경우", () => {
    it("제목을 비워 두고 때를 먼저 보이며, 설명이 오면 제목이 된다", async () => {
      const answer = Promise.withResolvers<void>();
      server.use(
        dayHandlers.heldActionSource(answer.promise, {
          call: "list-10",
          action: command("sample run"),
          description: "담을 파일을 확인한다",
          speech: null,
        }),
      );
      const detail = await openDetail("list-10");
      expect(plainText(detail)).toContain("돈시간3초");
      expect(
        within(detail).queryByRole("heading", { level: 2, name: /./ }),
      ).toBeNull();
      answer.resolve();

      expect(await findTitle(detail, "담을 파일을 확인한다")).toBeDefined();
    });
  });

  context("설명이 없는 긴 명령인 경우", () => {
    it("제목은 명령이고 원문을 모두 편 채로 보인다", async () => {
      const text = "sample run --every ".repeat(40).trim();
      serveAction("list-10", command(text));
      const detail = await openDetail("list-10");

      await findTitle(detail, "명령");
      expect(await within(detail).findByText(text)).toBeDefined();
      expect(
        isExpanded(within(detail).getByRole("button", { name: "명령 접기" })),
      ).toBe(true);
      expect(
        within(detail).queryByRole("button", { name: "명령 펼치기" }),
      ).toBeNull();
    });
  });

  context("명령도 읽기도 고치기도 아니거나 대상의 이름이 없는 경우", () => {
    it.each([
      ["맡긴 행동", "list-11", "Agent", "에이전트"],
      ["그 밖의 도구", "note-02", "WebFetch", "WebFetch"],
      ["이름 없는 읽기", "note-01", "Glob", "읽기"],
    ])(
      "설명이 없는 %s: 지금의 제목을 쓰고 원문을 편 채로 보인다",
      async (_, call, tool, title) => {
        serveAction(call, toolInput(tool, '{ "sample": "value" }'));
        const detail = await openDetail(call);

        await findTitle(detail, title);
        expect(
          await within(detail).findByText('{ "sample": "value" }'),
        ).toBeDefined();
        expect(
          isExpanded(
            within(detail).getByRole("button", { name: "도구에 준 값 접기" }),
          ),
        ).toBe(true);
      },
    );

    it("설명이 있는 맡긴 행동: 설명을 제목으로 보이고 원문을 접는다", async () => {
      serveAction("list-11", toolInput("Agent", '{ "sample": "value" }'), {
        description: "바뀐 코드를 새 눈으로 본다",
      });
      const detail = await openDetail("list-11");

      await findTitle(detail, "바뀐 코드를 새 눈으로 본다");
      expect(
        isExpanded(
          await within(detail).findByRole("button", {
            name: "도구에 준 값 보기",
          }),
        ),
      ).toBe(false);
      expect(within(detail).queryByText('{ "sample": "value" }')).toBeNull();
    });
  });

  context("같은 훅에 또 막힌 네모를 누른 경우", () => {
    it("막힘부터 통과까지를 때와 보인 글로 차례로 보이고, 연 행동의 명령은 이어짐에 되풀이하지 않는다", async () => {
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
          new RegExp(`^${secondsOf("list-09")}또막힘모두고르는말은쓸수없다$`),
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

  context("훅 둘이 같이 막은 행동이 이어진 경우", () => {
    const GUARD = "sample-commit-guard";
    const OTHER = "sample-path-guard";
    const againText = async (
      first: HookBlock[],
      second: HookBlock[],
    ): Promise<string> => {
      const blocksOf: Record<string, HookBlock[]> = {
        "list-08": first,
        "list-09": second,
      };
      server.use(
        dayHandlers.day("sample-shop", LAST_DAY, {
          ...sampleDay,
          actions: sampleDay.actions.map((action) => ({
            ...action,
            blocks: blocksOf[action.call] ?? action.blocks,
          })),
        }),
      );
      const chain = within(await openDetail("list-09")).getByRole("list", {
        name: "막힘의 이어짐",
      });
      await within(chain).findByText("모두 고르는 말은 쓸 수 없다");
      const [, again] = within(chain).getAllByRole("listitem");
      if (!again) throw new Error("둘째 막힘이 없다");

      return plainText(again);
    };

    it("앞의 행동을 훅 둘이 막았으면 또 막은 훅의 이름을 쓴다", async () => {
      expect(
        await againText(
          [
            { hook: GUARD, again: false },
            { hook: OTHER, again: false },
          ],
          [{ hook: GUARD, again: true }],
        ),
      ).toContain(`또막힘${GUARD}모두고르는말은`);
    });

    it("다시 막은 행동을 훅 둘이 막았으면 또 막은 훅의 이름만 쓴다", async () => {
      expect(
        await againText(
          [{ hook: GUARD, again: false }],
          [
            { hook: OTHER, again: false },
            { hook: GUARD, again: true },
          ],
        ),
      ).toContain(`또막힘${GUARD}모두고르는말은`);
    });

    it("두 행동을 저마다 훅 하나가 막았으면 이름을 쓰지 않는다", async () => {
      expect(
        await againText(
          [{ hook: GUARD, again: false }],
          [{ hook: GUARD, again: true }],
        ),
      ).toContain("또막힘모두고르는말은");
    });
  });

  context("보인 글에 도구의 머리말이 붙은 경우", () => {
    it("머리말을 뺀 글을 보인다", async () => {
      server.use(
        ruleHandlers.source("list-09", {
          ...againSource,
          said: piece(
            "PreToolUse:Bash hook error: [sample hook 10]: 모두 고르는 말은 쓸 수 없다",
          ),
        }),
      );
      const detail = await openDetail("list-09");

      expect(
        await within(detail).findByText("모두 고르는 말은 쓸 수 없다"),
      ).toBeDefined();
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
    it("상세를 열면 원문을 받고, 올린 때에는 받지 않는다", async () => {
      const asked: string[] = [];
      server.use(
        dayHandlers.everyActionSource(filterEdit, (call) => asked.push(call)),
      );
      await openAt(`${SHOP}?work=all&${centeredAt("list-07")}`);
      const block = await within(await findFloor()).findByRole("button", {
        name: /^고치기 filter\.ts/,
      });
      await userEvent.hover(block);
      await screen.findByRole("tooltip");
      expect(asked).toEqual([]);

      await userEvent.click(block);
      const detail = await findDetail();
      await userEvent.click(
        await within(detail).findByRole("button", { name: "고친 내용 보기" }),
      );
      expect(within(detail).getByText(filterEdit.before.text)).toBeDefined();
      expect(within(detail).getByText(filterEdit.after.text)).toBeDefined();
      expect(asked).toEqual(["list-07"]);
    });

    it("원문을 받지 못하면 제목은 명령이고 까닭을 보이며, 다시 시도하면 보인다", async () => {
      server.use(dayHandlers.failedActionSource("list-10"));
      const detail = await openDetail("list-10");
      expect(
        await within(detail).findByText("원문을 받지 못했다"),
      ).toBeDefined();
      expect(plainText(detail)).toContain("서버가기록을읽지못했어요");
      expect(plainText(detail)).toContain("돈시간3초");
      await findTitle(detail, "명령");
      await userEvent.click(
        within(detail).getByRole("button", { name: "다시 시도" }),
      );

      expect(await within(detail).findByText("sample run")).toBeDefined();
      expect(within(detail).queryByText("원문을 받지 못했다")).toBeNull();
    });
  });

  context("막힌 행동인 경우", () => {
    it("막힌 행동의 설명이 제목이고, 명령은 이어짐이 아니라 맨 아래에 접어 둔다", async () => {
      server.use(
        ruleHandlers.source("list-08", {
          ...firstSource,
          description: "바뀐 파일을 모두 담는다",
        }),
      );
      const detail = await openDetail("list-08");
      await findTitle(detail, "바뀐 파일을 모두 담는다");
      await within(detail).findByText("바꾼 파일을 하나씩 고른다");

      expect(plainText(detail)).toMatch(
        /막힘의이어짐.*작업목록에거르기더하기.*단계의근거.*명령보기$/,
      );
      expect(within(detail).queryByText("sample save --all")).toBeNull();
      await userEvent.click(
        within(detail).getByRole("button", { name: "명령 보기" }),
      );
      expect(within(detail).getByText("sample save --all")).toBeDefined();
    });
  });

  context("에이전트의 말과 단계의 할 일과 이유가 있는 명령인 경우", () => {
    const TODO = { todo: "거르기를 넣는다", why: "목록이 길어 찾기 어렵다" };
    const WORDS = {
      description: "담을 파일을 확인한다",
      speech: { text: piece("막힌 까닭을 읽었다. 하나만 담는다"), calls: 1 },
    };

    it("제목과 돈 시간 아래에 말과 할 일과 이유를 차례로 보이고, 원문은 접어 둔다", async () => {
      serveAction("list-10", command("sample save filter.ts"), WORDS);
      serveStarts([startOf("implement", listMs("list-06"), TODO)]);
      const detail = await openDetail("list-10");

      await expectReason(
        detail,
        /^왜막힌까닭을읽었다\.하나만담는다이단계에서할일거르기를넣는다이단계의이유목록이길어찾기어렵다$/,
      );
      expect(plainText(detail)).toMatch(
        /담을파일을확인한다.*돈시간3초.*왜막힌까닭을.*작업목록에거르기더하기.*명령보기$/,
      );
    });

    it("말 하나 뒤에 행동을 둘 불렀으면 같이 부른 수를 말 아래에 보인다", async () => {
      serveAction("list-10", command("sample save filter.ts"), {
        speech: { ...WORDS.speech, calls: 2 },
      });
      const detail = await openDetail("list-10");

      await expectReason(
        detail,
        /하나만담는다이말뒤에행동2개를같이불렀다이작업은/,
      );
    });

    it("말이 길면 접어 두고, 누르면 편다", async () => {
      serveAction("list-10", command("sample save filter.ts"), {
        speech: { text: piece("하나만 담는다\n".repeat(12)), calls: 1 },
      });
      const detail = await openDetail("list-10");
      const open = await within(await findReason(detail)).findByRole("button", {
        name: "말 펼치기",
      });
      expect(isExpanded(open)).toBe(false);
      await userEvent.click(open);

      expect(
        isExpanded(within(detail).getByRole("button", { name: "말 접기" })),
      ).toBe(true);
    });

    it("단계의 답이 오지 않아도 제목과 말과 원문을 먼저 보인다", async () => {
      serveAction("list-10", command("sample save filter.ts"), WORDS);
      server.use(dayHandlers.silentStages());
      const detail = await openDetail("list-10");

      await findTitle(detail, "담을 파일을 확인한다");
      await expectReason(detail, /^왜막힌까닭을읽었다\.하나만담는다/);
      expect(
        within(detail).getByRole("button", { name: "명령 보기" }),
      ).toBeDefined();
    });

    it("단계의 답을 못 받으면 그 자리에서만 다시 시도하고, 나머지는 그대로 보인다", async () => {
      serveAction("list-10", command("sample save filter.ts"), WORDS);
      serveStarts([startOf("implement", listMs("list-06"), TODO)]);
      server.use(dayHandlers.failedStages("sample-shop", "work-list"));
      const detail = await openDetail("list-10");
      const reason = await findReason(detail);
      const retry = await within(reason).findByRole("button", {
        name: "다시 시도",
      });
      await findTitle(detail, "담을 파일을 확인한다");
      await expectReason(detail, /^왜막힌까닭을읽었다\.하나만담는다/);
      expect(
        within(detail).getByRole("button", { name: "명령 보기" }),
      ).toBeDefined();
      expect(
        within(detail).getAllByRole("button", { name: "다시 시도" }),
      ).toHaveLength(1);
      await userEvent.click(retry);

      await expectReason(detail, /이단계에서할일거르기를넣는다/);
      await waitFor(() => {
        expect(plainText(detail)).toContain("에구현을시작했다고적었다.");
      });
    });

    it("원문의 답을 못 받으면 말을 받지 못했다고 하고, 다시 시도하는 동안에도 제목과 그 글을 그대로 둔다", async () => {
      const answer = Promise.withResolvers<void>();
      serveStarts([startOf("implement", listMs("list-06"), TODO)]);
      server.use(
        dayHandlers.failedActionSource("list-10"),
        dayHandlers.heldActionSource(answer.promise, {
          call: "list-10",
          action: command("sample save filter.ts"),
          ...WORDS,
        }),
      );
      const detail = await openDetail("list-10");
      const failed = /말을받지못했다.*이단계에서할일거르기를넣는다/;
      const expectFailed = async () => {
        await expectReason(detail, failed);
        await findTitle(detail, "명령");
      };
      await expectFailed();
      const retry = within(detail).getByRole("button", { name: "다시 시도" });
      expect(within(await findReason(detail)).queryByRole("button")).toBeNull();
      await userEvent.click(retry);
      await within(detail).findByRole("button", { name: "받는 중" });
      await expectFailed();
      answer.resolve();

      await findTitle(detail, "담을 파일을 확인한다");
      await expectReason(detail, /^왜막힌까닭을읽었다/);
    });
  });

  context("행동에 붙은 말이 없는 경우", () => {
    it("읽기: 제목은 종류와 파일 이름이고, 할 일과 이유 뒤에 말이 없다고 쓴다", async () => {
      serveAction("list-05", {
        tool: "Read",
        kind: "path",
        path: "src/list.tsx",
        range: { offset: null, limit: null, pages: null },
      });
      serveStarts([
        startOf("plan", listMs("list-04"), {
          todo: "걸음을 나눈다",
          why: "한 번에 하면 크다",
        }),
      ]);
      const detail = await openDetail("list-05");

      await findTitle(detail, "읽기 · list.tsx");
      await expectReason(
        detail,
        /^왜이단계에서할일걸음을나눈다이단계의이유한번에하면크다이행동에붙은말이없다$/,
      );
    });

    it.each([
      [
        "할 일과 이유를 적지 않은 작업",
        "list-07",
        /이작업은할일과이유를적지않았다/,
      ],
      ["단계 밖의 행동", "cart-07", /단계밖의행동이다/],
      ["단계를 모르는 행동", "note-01", /단계를몰라할일과이유를고를수없다/],
    ])("%s: 할 일과 이유가 없는 까닭을 쓴다", async (_, call, pattern) => {
      await expectReason(await openDetail(call), pattern);
    });
  });

  context("같은 단계를 두 번 시작하며 다른 이유를 적은 작업인 경우", () => {
    const FIRST = { todo: "거르기를 넣는다", why: "목록이 길다" };
    const SECOND = { todo: "막힌 것을 푼다", why: "저장이 막혔다" };

    it("두 시작 사이의 행동에는 먼저 적은 할 일과 이유를 보인다", async () => {
      serveStarts([
        startOf("implement", listMs("list-06"), FIRST),
        startOf("implement", listMs("list-08"), SECOND),
      ]);
      const detail = await openDetail("list-07");

      await expectReason(detail, /거르기를넣는다.*목록이길다/);
      expect(plainText(detail)).not.toContain("막힌것을푼다");
    });

    it("첫 시작보다 앞선 행동에는 적은 것이 없다고 쓰고, 뒤에 적은 글은 쓰지 않는다", async () => {
      serveStarts([
        startOf("design", listMs("list-01"), SECOND),
        startOf("implement", listMs("list-08"), FIRST),
      ]);
      const detail = await openDetail("list-07");

      await expectReason(detail, /이행동앞에적은할일과이유가없다/);
      expect(plainText(detail)).not.toContain("거르기를넣는다");
      expect(plainText(detail)).not.toContain("막힌것을푼다");
    });
  });

  context("단계를 적은 줄이 있는 작업인 경우", () => {
    const NO_OTHER = "이행동까지다른단계를적은기록이없다.";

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
      await within(detail).findByRole("button", { name: "고친 내용 보기" });
      await act(() => new Promise<void>((done) => setTimeout(done, 100)));

      expect(plainText(detail)).not.toContain("시작했다고적었다");
      expect(plainText(detail)).not.toContain(NO_OTHER);
    });
  });

  context.each([
    ["막히지 않은 행동", "list-10", "sample run"],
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
      await act(() => delay(50));
      const daysBefore = days;
      const askedBefore = [...asked];
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await waitFor(() => {
        expect(days).toBeGreaterThan(daysBefore);
      });
      await act(() => new Promise<void>((done) => setTimeout(done, 50)));

      expect(asked).toEqual(askedBefore);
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
      await within(detail).findByText("원문을 받지 못했다");
      expect(within(chain).queryByText("원문을 받지 못했다")).toBeNull();
      const [end] = within(chain).getAllByRole("listitem").slice(-1);
      if (!end) throw new Error("이어짐의 끝 행동이 없다");
      expect(plainText(end)).toMatch(/통과명령$/);
      await userEvent.click(
        within(detail).getByRole("button", { name: "다시 시도" }),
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
          await within(detail).findByRole("button", { name: "다시 시도" }),
        );

        const receiving = await within(detail).findByRole("button", {
          name: "받는 중",
        });
        expect(receiving.getAttribute("aria-disabled")).toBe("true");
        expect(document.activeElement).toBe(receiving);
        expect(plainText(detail)).toContain("서버가기록을읽지못했어요");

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
              within(detail).getAllByRole("button", { name: "다시 시도" }),
            ).toHaveLength(2);
          });
          for (const retry of within(detail).getAllByRole("button", {
            name: "다시 시도",
          })) {
            await userEvent.click(retry);
          }
          answer.resolve();

          expect(await within(chain).findByText(soonText)).toBeDefined();
          await waitFor(() => {
            expect(
              within(detail).getAllByRole("button", { name: "받는 중" }),
            ).toHaveLength(1);
          });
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
        const retry = await within(await findDetail()).findByRole("button", {
          name: "다시 시도",
        });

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
      expect(plainText(detail)).toContain("서버가기록을읽지못했어요");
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
