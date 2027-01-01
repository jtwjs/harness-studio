import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RuleDetailResponse, RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  hookDetail,
  HOOK_ROW,
  type Row,
  UNKNOWN_HOOK_ROW,
} from "@/shared/test/rule-samples.ts";
import {
  LAST_DAY,
  findDetail,
  openAt,
  plainText,
  prepareApp,
  searchValue,
} from "./test/open-app.tsx";

const HARNESS = "/devices";
const DEVICES = "/p/sample-shop/devices";
const OUTSIDE = "하네스 밖의 훅";
const UNKNOWN = "훅 모름";
const NEXTS = "바로 다음 차례";
const PROJECTS = "프로젝트마다의 어긋난 작업";
const PATTERNS = "막은 패턴";
const OVER_SUM = "한 번에 여러 패턴이 막아 더한 값이 막음보다 크다";

const GUARD: Row = {
  ...HOOK_ROW,
  id: "sample-guard",
  group: "drifted",
  drifted: { part: 1, whole: 12 },
};
const OTHER: Row = { ...HOOK_ROW, id: "other-guard", blocked: { value: 2 } };
const THIRD: Row = { ...HOOK_ROW, id: "third-guard", blocked: { value: 1 } };
const OUTSIDE_ROW: Row = {
  ...UNKNOWN_HOOK_ROW,
  kind: "hook-outside",
  blocked: { value: 3 },
};
const GUARD_DETAIL: RuleDetailResponse = {
  ...hookDetail({ ...GUARD, blocked: { value: 4 } }),
  byProject: [
    { project: "sample-shop", blocked: 3, drifted: { part: 1, whole: 8 } },
    { project: "sample-notes", blocked: 1, drifted: { part: 0, whole: 4 } },
  ],
  patterns: [
    { pattern: "pattern-a", blocked: 3 },
    { pattern: "", blocked: 1 },
  ],
  nextCounts: [
    { next: "blocked-again", blocked: 1 },
    { next: "success", blocked: 2 },
    { next: "no-record", blocked: 1 },
  ],
};

const NO_JUDGMENTS = { none: "no-record" } as const;
const LIST: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: "2026-11-05T00:00:00.000Z", violations: null },
  nextCounts: [{ next: "success", blocked: 5 }],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
  rows: [GUARD, OTHER, THIRD, OUTSIDE_ROW, UNKNOWN_HOOK_ROW],
  judgments: { must: NO_JUDGMENTS, recommended: NO_JUDGMENTS },
  measured: {
    from: "2026-11-05T00:00:00.000Z",
    to: "2026-12-01T01:00:00.000Z",
    readAt: "2026-12-01T01:01:00.000Z",
  },
};

prepareApp();

describe("[장치]의 훅 상세", () => {
  beforeEach(() => {
    server.use(
      ruleHandlers.list(LIST),
      ruleHandlers.detail("hook/sample-guard", GUARD_DETAIL),
    );
  });

  afterEach(() => {
    document.documentElement.style.removeProperty("--breakpoint-wide");
  });

  const findRowButton = async (name: string) =>
    within(await screen.findByRole("table", { name: "훅" })).findByRole(
      "button",
      { name: new RegExp(`^${name}`) },
    );
  const pick = async (name: string) =>
    userEvent.click(await findRowButton(name));
  const findTitle = async (name: string) =>
    within(await findDetail()).findByRole("heading", { level: 2, name });
  const detailText = async () => plainText(await findDetail());
  const findItems = async (name: string) =>
    within(await within(await findDetail()).findByRole("list", { name }))
      .getAllByRole("listitem")
      .map(plainText);
  const queryDetail = () =>
    screen.queryByRole("complementary", { name: "상세" });

  context("상세의 답이 표보다 새로운 경우", () => {
    it("오기 전에는 표의 수를, 온 뒤에는 상세의 수를 보인다", async () => {
      const released = Promise.withResolvers<void>();
      server.use(
        ruleHandlers.heldDetail(
          released.promise,
          "hook/sample-guard",
          GUARD_DETAIL,
        ),
      );
      await openAt(`${HARNESS}?hook=sample-guard`);
      await findTitle("sample-guard");
      expect(await detailText()).toContain(
        "막음3돈횟수40막은비율7.5%세션안거듭1",
      );

      released.resolve();
      expect(await findItems(NEXTS)).toEqual([
        "또막힘1/4",
        "통과2/4",
        "기록없음1/4",
      ]);
      expect(await detailText()).toContain("막음4돈횟수40");
    });
  });

  context("프로젝트 둘에서 막은 훅을 하네스에서 연 경우", () => {
    it("어긋난 작업을 모두의 것과 프로젝트마다의 것으로 보인다", async () => {
      await openAt(`${HARNESS}?hook=sample-guard`);

      expect(await findItems(PROJECTS)).toEqual([
        "sample-shop막음31/8",
        "sample-notes막음10/4",
      ]);
      expect(await detailText()).toContain("어긋난작업1/12");
    });
  });

  context("프로젝트의 [장치]에서 연 경우", () => {
    it("프로젝트마다의 줄이 없다", async () => {
      await openAt(`${DEVICES}?hook=sample-guard`);
      await findItems(NEXTS);

      expect(await detailText()).toContain("어긋난작업1/12");
      expect(
        within(await findDetail()).queryByRole("list", { name: PROJECTS }),
      ).toBeNull();
    });
  });

  describe("막은 패턴마다의 수", () => {
    context("더한 값이 막음과 같은 경우", () => {
      it("패턴이 없는 막음을 「상세 없음」으로 적고, 더 크다는 글은 없다", async () => {
        await openAt(`${HARNESS}?hook=sample-guard`);

        expect(await findItems(PATTERNS)).toEqual(["pattern-a3", "상세없음1"]);
        expect(screen.queryByText(OVER_SUM)).toBeNull();
      });
    });

    context("한 번에 패턴 둘이 막아 더한 값이 막음보다 큰 경우", () => {
      it("까닭을 적는다", async () => {
        server.use(
          ruleHandlers.detail("hook/sample-guard", {
            ...GUARD_DETAIL,
            row: { ...GUARD, blocked: { value: 1 } },
            patterns: [
              { pattern: "pattern-a", blocked: 1 },
              { pattern: "pattern-b", blocked: 1 },
            ],
          }),
        );
        await openAt(`${HARNESS}?hook=sample-guard`);

        expect(await findItems(PATTERNS)).toEqual(["pattern-a1", "pattern-b1"]);
        expect(
          await within(await findDetail()).findByText(OVER_SUM),
        ).toBeDefined();
      });
    });
  });

  context("고른 기간에 막지 않은 훅인 경우", () => {
    it("막음 0과 돈 횟수만 있고, 빈 목록을 늘어놓지 않는다", async () => {
      const quiet: Row = {
        ...GUARD,
        group: "no-block",
        blocked: { value: 0 },
        againInSession: { value: 0 },
        blockedRate: { part: 0, whole: 40 },
        drifted: { part: 0, whole: 12 },
        blockedAt: [],
        byProject: [],
      };
      server.use(
        ruleHandlers.list({ ...LIST, rows: [quiet] }),
        ruleHandlers.detail("hook/sample-guard", {
          ...hookDetail(quiet),
          byProject: [
            {
              project: "sample-shop",
              blocked: 0,
              drifted: { part: 0, whole: 12 },
            },
          ],
        }),
      );
      await openAt(`${HARNESS}?hook=sample-guard`);

      expect(await findItems(PROJECTS)).toEqual(["sample-shop막음00/12"]);
      expect(await detailText()).toContain("막음0돈횟수40");
      const detail = within(await findDetail());
      expect(detail.queryByRole("list", { name: NEXTS })).toBeNull();
      expect(detail.queryByRole("list", { name: PATTERNS })).toBeNull();
    });
  });

  context("어느 훅인지 모르는 줄을 연 경우", () => {
    it.each([
      [OUTSIDE, "hook-outside", OUTSIDE_ROW],
      [UNKNOWN, "hook-unknown", UNKNOWN_HOOK_ROW],
    ] as const)(
      "막음만 세고, 다음 차례 · 어긋난 작업 · 패턴이 없다: %s",
      async (name, path, row) => {
        let isAnswered = false;
        server.use(
          ruleHandlers.answeringDetail(path, () => {
            isAnswered = true;

            return {
              ...hookDetail(row),
              byProject: null,
              patterns: null,
              nextCounts: null,
            };
          }),
        );
        await openAt(HARNESS);
        await pick(name);
        await findTitle(name);
        await waitFor(() => {
          expect(isAnswered).toBe(true);
        });

        const text = await detailText();
        expect(text).toContain("막음3돈횟수기록없음");
        for (const gone of [NEXTS, "어긋난 작업", PATTERNS]) {
          expect(text).not.toContain(gone.replaceAll(" ", ""));
        }
      },
    );
  });

  context("상세를 받지 못한 경우", () => {
    it("머리와 수는 표의 값으로 두고 까닭을 보이며, 다시 시도하면 채운다", async () => {
      server.use(ruleHandlers.failedDetail("hook/sample-guard"));
      await openAt(`${HARNESS}?hook=sample-guard`);
      const detail = within(await findDetail());

      expect(await detail.findByText("훅의 상세를 받지 못했다")).toBeDefined();
      expect(await findTitle("sample-guard")).toBeDefined();
      expect(await detailText()).toContain("막음3돈횟수40");

      await userEvent.click(detail.getByRole("button", { name: "다시 시도" }));
      expect(await findItems(NEXTS)).toHaveLength(3);
      expect(await detailText()).toContain("막음4돈횟수40");
    });
  });

  context("하네스와 프로젝트에서 저마다 연 경우", () => {
    it.each([
      [HARNESS, { days: "30", lastDay: LAST_DAY }],
      [DEVICES, { days: "30", lastDay: LAST_DAY, project: "sample-shop" }],
    ])("표와 같은 기간과 프로젝트로 부른다: %s", async (path, query) => {
      const asked: Record<string, string>[] = [];
      server.use(
        ruleHandlers.answeringDetail("hook/sample-guard", (search) => {
          asked.push(Object.fromEntries(search));

          return GUARD_DETAIL;
        }),
      );
      await openAt(`${path}?days=30&hook=sample-guard`);
      await findItems(NEXTS);

      expect(asked).toEqual([query]);
    });
  });

  describe("상세를 여닫는 주소", () => {
    context("상세가 열린 채 다른 훅을 누르고 뒤로 간 경우", () => {
      it("둘째 훅으로 바뀌었다가 상세가 닫힌 목록으로 돌아온다", async () => {
        await openAt(HARNESS);
        await findRowButton("sample-guard");
        const opened = window.history.length;
        await pick("sample-guard");
        await findTitle("sample-guard");
        expect(window.history.length).toBe(opened + 1);

        await pick("other-guard");
        await findTitle("other-guard");
        expect(window.history.length).toBe(opened + 1);

        act(() => window.history.back());
        await waitFor(() => {
          expect(queryDetail()).toBeNull();
        });
        expect(searchValue("hook")).toBeNull();
      });
    });

    context("앞 훅의 상세를 본 뒤 다른 훅의 상세를 기다리는 경우", () => {
      it("앞 훅의 값을 남기지 않고 새 훅의 표 값을 보인다", async () => {
        const released = Promise.withResolvers<void>();
        server.use(
          ruleHandlers.heldDetail(
            released.promise,
            "hook/other-guard",
            hookDetail(OTHER),
          ),
        );
        await openAt(`${HARNESS}?hook=sample-guard`);
        await findItems(NEXTS);
        await pick("other-guard");
        await findTitle("other-guard");

        expect(await detailText()).toContain("막음2돈횟수40");
        expect(
          within(await findDetail()).queryByRole("list", { name: NEXTS }),
        ).toBeNull();
        released.resolve();
      });
    });

    context("닫기를 누르거나 Esc를 친 경우", () => {
      it.each([
        [
          "닫기",
          async () =>
            userEvent.click(
              await within(await findDetail()).findByRole("button", {
                name: "닫기",
              }),
            ),
        ],
        ["Esc", () => userEvent.keyboard("{Escape}")],
      ] as const)(
        "지금 주소를 갈고 초점을 그 줄로 돌린다: %s",
        async (_, close) => {
          await openAt(HARNESS);
          await pick("other-guard");
          await findTitle("other-guard");
          const opened = window.history.length;
          await close();

          await waitFor(() => {
            expect(queryDetail()).toBeNull();
          });
          expect(searchValue("hook")).toBeNull();
          expect(window.history.length).toBe(opened);
          expect(document.activeElement).toBe(
            await findRowButton("other-guard"),
          );
        },
      );
    });
  });

  context("좁은 창인 경우", () => {
    it("표에서 뺀 돈 횟수 · 막은 비율 · 세션 안 거듭을 상세에서 보인다", async () => {
      document.documentElement.style.setProperty("--breakpoint-wide", "1024px");
      await openAt(`${HARNESS}?hook=sample-guard`);
      const detail = await screen.findByRole("dialog", { name: "상세" });
      await within(detail).findByRole("list", { name: NEXTS });

      expect(plainText(detail)).toContain(
        "막음4돈횟수40막은비율7.5%세션안거듭1",
      );
    });
  });
});
