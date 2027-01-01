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
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  hookDetail,
  HOOK_ROW,
  type Row,
  RULE_ROW,
  ruleDetail,
  SCENE,
} from "@/shared/test/rule-samples.ts";
import {
  LAST_DAY,
  openAt,
  press,
  prepareApp,
  searchValue,
} from "./test/open-app.tsx";

const HARNESS = "/devices";
const rowOf = (id: string, blocked: number): Row => ({
  ...HOOK_ROW,
  id,
  blocked: { value: blocked },
});
const ROWS = [
  rowOf("first-guard", 3),
  rowOf("second-guard", 2),
  rowOf("third-guard", 1),
];
const NO_JUDGMENTS = { none: "no-record" } as const;
const LIST: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: "2026-11-05T00:00:00.000Z", violations: null },
  nextCounts: [{ next: "success", blocked: 6 }],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
  rows: ROWS,
  judgments: { must: NO_JUDGMENTS, recommended: NO_JUDGMENTS },
  measured: {
    from: "2026-11-05T00:00:00.000Z",
    to: "2026-12-01T01:00:00.000Z",
    readAt: "2026-12-01T01:01:00.000Z",
  },
};
const RULES = "/devices?kind=rule";
const violatedRule = (id: string, violated: number): Row => ({
  ...RULE_ROW,
  id,
  group: "violated",
  drifted: { part: violated, whole: 5 },
  judgments: { violated, kept: 1, notApplicable: 0, unknown: 0 },
  violationRate: { part: violated, whole: violated + 1 },
});
const RULE_ROWS: Row[] = [
  violatedRule("first-rule", 3),
  violatedRule("second-rule", 2),
  {
    ...RULE_ROW,
    id: "folded-rule",
    group: "not-judged",
    drifted: { part: 0, whole: 0 },
    judgments: NO_JUDGMENTS,
    violationRate: NO_JUDGMENTS,
    judgedAt: [],
    judgedEver: { value: 0 },
  },
];
const SCENES = ["scene-a", "scene-b", "scene-c"].map((name, index) => ({
  ...SCENE,
  call: `call-${name}`,
  at: `2026-11-30T0${5 - index}:00:00.000Z`,
  work: { key: name, name: `일 ${name}`, track: null },
  pattern: name,
  ruleValue: `first-guard/${name}`,
}));
const sourceOf = (call: string) => ({
  call,
  blocked: {
    tool: "Bash",
    kind: "command" as const,
    command: { text: `blocked ${call}`, length: 8 + call.length, cut: false },
  },
  said: { none: "no-record" } as const,
  next: { none: "none" } as const,
  results: [],
  description: null,
  speech: null,
});

const findRowButton = async (name: string) =>
  within(await screen.findByRole("table", { name: "훅" })).findByRole(
    "button",
    { name: new RegExp(`^${name}`) },
  );
const findRuleButton = async (name: string) =>
  within(await screen.findByRole("table", { name: "규칙" })).findByRole(
    "button",
    { name: new RegExp(`^${name}`) },
  );
const findTitle = (name: string) =>
  screen.findByRole("heading", { level: 2, name });
const waitForScene = (name: string | null) =>
  waitFor(() => {
    const opened = screen
      .queryAllByRole("button", { name: /다음 차례/, expanded: true })
      .map(({ textContent }) => /scene-[abc]/.exec(textContent)?.[0]);
    expect(opened).toEqual(name === null ? [] : [name]);
  });
/** `userEvent`는 대괄호를 키의 이름을 묶는 글자로 읽는다. */
const pressBracket = (key: "[" | "]") =>
  fireEvent.keyDown(document.body, {
    key,
    code: key === "[" ? "BracketLeft" : "BracketRight",
  });
const type = (keys: string) => userEvent.keyboard(keys);

prepareApp();

describe("[장치]의 글자 키", () => {
  beforeEach(() => {
    server.use(
      ruleHandlers.list(LIST),
      ...ROWS.map((row) =>
        ruleHandlers.detail(`hook/${row.id}`, hookDetail(row)),
      ),
      ...SCENES.map(({ call }) => ruleHandlers.source(call, sourceOf(call))),
    );
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.style.removeProperty("--breakpoint-wide");
  });

  describe("훅 옮기기", () => {
    context("눌러 연 상세에서 j를 치고 뒤로 간 경우", () => {
      it("상세와 주소가 둘째 훅으로 바뀌었다가 닫힌 목록으로 돌아온다", async () => {
        await openAt(HARNESS);
        await userEvent.click(await findRowButton("first-guard"));
        await findTitle("first-guard");
        await type("j");
        await findTitle("second-guard");
        expect(searchValue("hook")).toBe("second-guard");

        act(() => window.history.back());
        await waitFor(() => {
          expect(searchValue("hook")).toBeNull();
        });
        expect(
          screen.queryByRole("complementary", { name: "상세" }),
        ).toBeNull();
      });
    });

    context("상세가 닫힌 목록인 경우", () => {
      it("초점만 첫 줄부터 옮기고 주소는 그대로다", async () => {
        await openAt(HARNESS);
        await findRowButton("first-guard");
        const address = window.location.href;

        await type("j");
        expect(document.activeElement).toBe(await findRowButton("first-guard"));
        await type("j");
        expect(document.activeElement).toBe(
          await findRowButton("second-guard"),
        );
        await type("k");
        expect(document.activeElement).toBe(await findRowButton("first-guard"));
        await type("k");
        expect(document.activeElement).toBe(await findRowButton("first-guard"));
        expect(window.location.href).toBe(address);
      });
    });

    context("한글 자판인 경우", () => {
      it("같은 자리의 키로 듣는다", async () => {
        await openAt(`${HARNESS}?hook=first-guard`);
        await findTitle("first-guard");
        fireEvent.keyDown(document.body, { key: "ㅓ", code: "KeyJ" });

        expect(await findTitle("second-guard")).toBeDefined();
      });
    });

    context("좁은 창에서 상세가 목록을 덮은 경우", () => {
      it("상세를 바꾼다", async () => {
        document.documentElement.style.setProperty(
          "--breakpoint-wide",
          "1024px",
        );
        await openAt(`${HARNESS}?hook=first-guard`);
        await findTitle("first-guard");
        await type("j");

        expect(await findTitle("second-guard")).toBeDefined();
      });
    });
  });

  describe("규칙 옮기기", () => {
    beforeEach(() => {
      server.use(
        ruleHandlers.list({ ...LIST, rows: RULE_ROWS }),
        ...RULE_ROWS.map((row) =>
          ruleHandlers.detail(`rule/${row.id}`, ruleDetail(row)),
        ),
      );
    });

    context("눌러 연 상세에서 j를 치고 뒤로 간 경우", () => {
      it("상세와 주소가 둘째 규칙으로 바뀌었다가 닫힌 목록으로 돌아온다", async () => {
        await openAt(RULES);
        await userEvent.click(await findRuleButton("first-rule"));
        await findTitle("first-rule");
        await type("j");
        await findTitle("second-rule");
        expect(searchValue("rule")).toBe("second-rule");

        act(() => window.history.back());
        await waitFor(() => {
          expect(searchValue("rule")).toBeNull();
        });
        expect(
          screen.queryByRole("complementary", { name: "상세" }),
        ).toBeNull();
      });
    });

    context("상세가 닫힌 목록인 경우", () => {
      it("초점만 옮기고 접힌 묶음의 규칙에는 서지 않는다", async () => {
        await openAt(RULES);
        await findRuleButton("first-rule");
        const address = window.location.href;

        await type("j");
        expect(document.activeElement).toBe(await findRuleButton("first-rule"));
        await type("jj");
        expect(document.activeElement).toBe(
          await findRuleButton("second-rule"),
        );
        await type("k");
        expect(document.activeElement).toBe(await findRuleButton("first-rule"));
        expect(window.location.href).toBe(address);
      });
    });

    context("규칙의 상세에서 대괄호를 친 경우", () => {
      it("규칙과 주소가 그대로다", async () => {
        await openAt(`${RULES}&rule=first-rule`);
        await findTitle("first-rule");
        const address = window.location.href;
        pressBracket("]");
        pressBracket("[");
        await act(() => new Promise<void>((done) => setTimeout(done, 50)));

        expect(window.location.href).toBe(address);
        expect(await findTitle("first-rule")).toBeDefined();
      });
    });
  });

  describe("장면 옮기기", () => {
    context("장면 셋 가운데 둘째가 열린 경우", () => {
      it("]는 셋째를, [는 앞의 것을 열고 지금 주소를 간다", async () => {
        server.use(
          ruleHandlers.detail("hook/first-guard", {
            ...hookDetail(HOOK_ROW),
            row: ROWS[0] ?? HOOK_ROW,
            scenes: SCENES,
          }),
        );
        await openAt(`${HARNESS}?hook=first-guard`);
        await screen.findAllByRole("button", { name: /다음 차례/ });
        const opened = window.history.length;

        await waitForScene(null);
        pressBracket("]");
        await waitForScene("scene-a");
        pressBracket("]");
        await waitForScene("scene-b");
        pressBracket("]");
        await waitForScene("scene-c");
        expect(searchValue("scene")).toContain("call-scene-c");
        pressBracket("]");
        await waitForScene("scene-c");
        pressBracket("[");
        await waitForScene("scene-b");
        expect(window.history.length).toBe(opened);
      });
    });
  });

  describe("듣지 않는 때", () => {
    const expectFirst = async () => {
      await act(() => new Promise<void>((done) => setTimeout(done, 50)));
      expect(searchValue("hook")).toBe("first-guard");
    };
    const expectHeard = async () => {
      await type("j");
      expect(await findTitle("second-guard")).toBeDefined();
    };

    context("글자를 치는 칸에 초점이 있는 경우", () => {
      it("고른 훅이 그대로이고, 벗어나면 다시 듣는다", async () => {
        await openAt(`${HARNESS}?hook=first-guard`);
        await findTitle("first-guard");
        const field = document.createElement("input");
        document.body.append(field);
        act(() => field.focus());
        await type("j");

        expect(field.value).toBe("j");
        await expectFirst();
        field.remove();
        await expectHeard();
      });
    });

    context("다른 키를 같이 누른 경우", () => {
      it.each(["Control", "Meta", "Alt"])(
        "고른 훅이 그대로이고, 떼면 다시 듣는다: %s",
        async (held) => {
          await openAt(`${HARNESS}?hook=first-guard`);
          await findTitle("first-guard");
          await type(`{${held}>}j{/${held}}`);

          await expectFirst();
          await expectHeard();
        },
      );
    });

    context("안내 창이 열린 경우", () => {
      it("고른 훅이 그대로이고, 벗어나면 다시 듣는다", async () => {
        await openAt(`${HARNESS}?hook=first-guard`);
        await findTitle("first-guard");
        await press("키 조작 안내");
        await screen.findByRole("dialog", { name: "키 조작" });
        await type("j");

        await expectFirst();
        await press("안내 닫기");
        await expectHeard();
      });
    });
  });

  describe("안내 창의 글자 키 스위치", () => {
    const openGuide = async () => {
      await press("키 조작 안내");

      return within(await screen.findByRole("dialog", { name: "키 조작" }));
    };

    context("끈 경우", () => {
      it("글자 키는 먹지 않고 화살표는 먹으며, 다시 열어도 꺼져 있다", async () => {
        await openAt(HARNESS);
        await findRowButton("first-guard");
        const guide = await openGuide();
        const toggle = guide.getByRole("switch", { name: "글자 키" });
        expect(toggle.getAttribute("aria-checked")).toBe("true");
        await userEvent.click(toggle);
        expect(toggle.getAttribute("aria-checked")).toBe("false");
        await userEvent.click(guide.getByRole("button", { name: "안내 닫기" }));

        const row = await findRowButton("first-guard");
        act(() => row.focus());
        await type("j");
        expect(document.activeElement).toBe(row);
        await type("{ArrowDown}");
        expect(document.activeElement).toBe(
          await findRowButton("second-guard"),
        );

        cleanup();
        await openAt(HARNESS);
        await findRowButton("first-guard");
        expect(
          (await openGuide())
            .getByRole("switch", { name: "글자 키" })
            .getAttribute("aria-checked"),
        ).toBe("false");
      });
    });

    context("저장소를 막아 둔 브라우저인 경우", () => {
      it("그 창에서는 끈 대로 돈다", async () => {
        vi.stubGlobal("localStorage", {
          getItem: () => {
            throw new Error("막음");
          },
          setItem: () => {
            throw new Error("막음");
          },
          clear: () => {},
        });
        await openAt(`${HARNESS}?hook=first-guard`);
        await findTitle("first-guard");
        const guide = await openGuide();
        await userEvent.click(guide.getByRole("switch", { name: "글자 키" }));
        await userEvent.click(guide.getByRole("button", { name: "안내 닫기" }));
        await type("j");
        await act(() => new Promise<void>((done) => setTimeout(done, 50)));

        expect(searchValue("hook")).toBe("first-guard");
      });
    });

    context("안내를 연 경우", () => {
      it("네 키를 적는다", async () => {
        await openAt(HARNESS);
        await findRowButton("first-guard");
        const items = (await openGuide())
          .getAllByRole("listitem")
          .map(({ textContent }) => textContent.replaceAll(/\s/g, ""));

        expect(items).toContain("훅이나규칙옮기기jk");
        expect(items).toContain("장면옮기기[]");
      });
    });
  });
});
