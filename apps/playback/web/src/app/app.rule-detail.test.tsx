import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RuleDetailResponse, RulesResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { type Row, RULE_ROW, ruleDetail } from "@/shared/test/rule-samples.ts";
import {
  LAST_DAY,
  findDetail,
  openAt,
  plainText,
  prepareApp,
  searchValue,
} from "./test/open-app.tsx";

type Verdict = NonNullable<RuleDetailResponse["verdicts"]>[number];
type Project = NonNullable<RuleDetailResponse["ruleProjects"]>[number];

const HARNESS = "/devices?kind=rule";
const DEVICES = "/p/sample-shop/devices?kind=rule";
const VIOLATED = "위반한 때";
const KEPT = "지킨 때";
const NOT_APPLICABLE = "해당 없음";
const UNKNOWN = "모름";
const PLACES = "위반한 자리";
const PROJECTS = "프로젝트마다의 위반";
const TEXT = "한 동작의 시험은 파일 <b>하나</b>에만 둔다";

const at = (time: string) => new Date(`2026-${time}:00`).toISOString();
const verdict = (time: string, over: Partial<Verdict> = {}): Verdict => ({
  call: `judge-${time}`,
  at: at(time),
  result: "kept",
  project: "sample-shop",
  work: { key: `work-${time}`, name: `일 ${time}`, track: null },
  branch: `feature/${time}`,
  places: [],
  ...over,
});
const project = (name: string, over: Partial<Project> = {}): Project => ({
  project: name,
  judgments: { violated: 3, kept: 2, notApplicable: 1, unknown: 0 },
  drifted: { part: 3, whole: 5 },
  file: "testing.md",
  text: TEXT,
  ...over,
});

const ONE_PLACE: Row = {
  ...RULE_ROW,
  id: "one-place",
  group: "violated",
  drifted: { part: 3, whole: 5 },
  judgments: { violated: 3, kept: 2, notApplicable: 1, unknown: 0 },
  violationRate: { part: 3, whole: 5 },
  files: ["testing.md"],
};
const OTHER: Row = { ...ONE_PLACE, id: "other-rule", strength: "recommended" };
const UNJUDGED: Row = {
  ...RULE_ROW,
  id: "never-judged",
  group: "not-judged",
  drifted: { part: 0, whole: 0 },
  judgments: { none: "no-record" },
  violationRate: { none: "no-record" },
  judgedAt: [],
  judgedEver: { value: 0 },
};
const DETAIL: RuleDetailResponse = {
  ...ruleDetail(ONE_PLACE),
  measured: {
    from: at("11-05T00:00"),
    to: at("12-01T09:58"),
    readAt: at("12-01T10:01"),
  },
  verdicts: [
    verdict("11-30T14:20", {
      result: "violated",
      work: { key: "pay", name: "결제 고치기", track: "pay-retry" },
      branch: "feature/pay",
      places: ["src/a.test.ts:52", "src/b.test.ts:8"],
    }),
    verdict("11-29T11:00", { result: "violated", work: null }),
    verdict("11-28T09:05", {
      result: "violated",
      project: null,
      work: null,
      branch: null,
      places: ["src/c.test.ts:3"],
    }),
    verdict("11-27T08:00"),
    verdict("11-26T08:00"),
    verdict("11-25T08:00", { result: "notApplicable" }),
  ],
  ruleProjects: [project("sample-shop")],
};
const LIST: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: null, violations: at("11-05T00:00") },
  nextCounts: [],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  rows: [ONE_PLACE, OTHER, UNJUDGED],
  judgments: {
    must: { violated: 3, kept: 2, notApplicable: 1, unknown: 0 },
    recommended: { violated: 3, kept: 2, notApplicable: 1, unknown: 0 },
  },
  measured: DETAIL.measured,
};

prepareApp();

describe("[장치]의 규칙 상세", () => {
  const serve = (over: Partial<RuleDetailResponse>) =>
    server.use(ruleHandlers.detail("rule/one-place", { ...DETAIL, ...over }));

  beforeEach(() => {
    server.use(
      ruleHandlers.list(LIST),
      ruleHandlers.detail("rule/other-rule", {
        ...DETAIL,
        row: OTHER,
        ruleProjects: [project("sample-shop", { text: "다른 규칙의 글" })],
      }),
    );
    serve({});
  });

  const findRowButton = async (name: string) =>
    within(await screen.findByRole("table", { name: "규칙" })).findByRole(
      "button",
      { name: new RegExp(`^${name}`) },
    );
  const pick = async (name: string) =>
    userEvent.click(await findRowButton(name));
  const findTitle = async (name: string) =>
    within(await findDetail()).findByRole("heading", { level: 2, name });
  const detailText = async () => plainText(await findDetail());
  const findList = async (name: string) =>
    within(await findDetail()).findByRole("list", { name });
  /** 자리의 목록은 줄 안에 들어 있어, 바로 아래의 줄만 센다. */
  const findItems = async (name: string) => {
    const list = await findList(name);

    return within(list)
      .getAllByRole("listitem")
      .filter(({ parentElement }) => parentElement === list)
      .map(plainText);
  };
  const queryList = async (name: string) =>
    within(await findDetail()).queryByRole("list", { name });
  const queryDetail = () =>
    screen.queryByRole("complementary", { name: "상세" });

  context("위반 3과 지킴 2가 저마다 다른 브랜치의 것인 경우", () => {
    it("규칙의 글과 파일, 세 수와 분모가 붙은 비율, 어긋난 브랜치와 잰 시각이 있다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);
      await findItems(VIOLATED);

      const text = await detailText();
      for (const shown of [
        "필수",
        "testing.md",
        "위반3지킴2해당없음1위반비율60%·3/5",
        "어긋난브랜치3/5",
        "판정6",
        "12-0110:01기준",
      ]) {
        expect(text).toContain(shown);
      }
      expect(text).not.toContain("어긋난작업");
      expect(text).not.toContain("빠져있다");
    });

    it("규칙의 글을 글자 그대로 보인다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);

      expect(await within(await findDetail()).findByText(TEXT)).toBeDefined();
    });
  });

  context("첫 수에 못 넣은 판정이 셋인 경우", () => {
    it("몇 번이 왜 빠졌는지 적는다", async () => {
      serve({ leftOutOfDrift: 3 });
      await openAt(`${HARNESS}&rule=one-place`);
      await findItems(VIOLATED);

      expect(
        within(await findDetail()).getByText(
          "브랜치를 모르거나 기준 브랜치에서 한 판정 3번은 빠져 있다",
        ),
      ).toBeDefined();
    });
  });

  context("분모가 다섯보다 작은 경우", () => {
    it("위반 비율을 분수로만 적는다", async () => {
      serve({
        row: {
          ...ONE_PLACE,
          judgments: { violated: 1, kept: 2, notApplicable: 0, unknown: 0 },
          violationRate: { part: 1, whole: 3 },
        },
      });
      await openAt(`${HARNESS}&rule=one-place`);
      await findItems(VIOLATED);

      const text = await detailText();
      expect(text).toContain("위반비율1/3");
      expect(text).not.toContain("33%");
    });
  });

  describe("판정의 묶음", () => {
    const violatedAt = (places: string[]) =>
      verdict("11-30T14:20", { result: "violated", places });
    const findPlaces = async () =>
      within(await findList(PLACES))
        .getAllByRole("listitem")
        .map(plainText);
    const queryMore = async () =>
      within(await findDetail()).queryByRole("button", { name: /더 보기$/ });

    it("위반은 때 · 작업 · 브랜치와 자리를 새것부터 적는다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);

      expect(await findItems(VIOLATED)).toEqual([
        "11-3014:20결제고치기feature/paysrc/a.test.ts:52src/b.test.ts:8",
        "11-2911:00작업모름feature/11-29T11:00자리기록없음",
        "11-2809:05작업모름src/c.test.ts:3",
      ]);
      expect(
        within(await findList(VIOLATED)).getAllByRole("list", { name: PLACES }),
      ).toHaveLength(2);
    });

    it("다른 묶음은 때와 작업과 브랜치만 적고, 수가 0인 묶음은 없다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);

      expect(await findItems(KEPT)).toEqual([
        "11-2708:00일11-27T08:00feature/11-27T08:00",
        "11-2608:00일11-26T08:00feature/11-26T08:00",
      ]);
      expect(await findItems(NOT_APPLICABLE)).toHaveLength(1);
      expect(await queryList(UNKNOWN)).toBeNull();
    });

    it("작업의 이름은 그날의 타임라인에서 그 작업을 여는 링크다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);
      const links = within(await findList(VIOLATED)).getAllByRole("link");

      expect(links).toHaveLength(1);
      const { pathname, searchParams } = new URL(
        links[0]?.getAttribute("href") ?? "",
        window.location.origin,
      );
      expect(pathname).toBe("/p/sample-shop/timeline");
      expect(searchParams.get("day")).toBe("2026-11-30");
      expect(searchParams.get("work")).toBe("pay");
    });

    it("줄 끝의 브랜치에 전체 이름이 붙어 있다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);

      const branch = within(await findList(VIOLATED)).getByTitle("feature/pay");
      expect(plainText(branch)).toBe("feature/pay");
    });

    context("한 때의 자리가 다섯인 경우", () => {
      it("셋만 보이고, 누르면 나머지를 보인다", async () => {
        serve({
          verdicts: [
            violatedAt(["a.ts:1", "b.ts:2", "c.ts:3", "d.ts:4", "e.ts:5"]),
          ],
        });
        await openAt(`${HARNESS}&rule=one-place`);
        expect(await findPlaces()).toEqual(["a.ts:1", "b.ts:2", "c.ts:3"]);

        await userEvent.click(
          within(await findDetail()).getByRole("button", {
            name: "2곳 더 보기",
          }),
        );
        expect(await findPlaces()).toEqual([
          "a.ts:1",
          "b.ts:2",
          "c.ts:3",
          "d.ts:4",
          "e.ts:5",
        ]);
        expect(await queryMore()).toBeNull();
      });
    });

    context("한 때의 자리가 셋인 경우", () => {
      it("모두 보이고 더 보기가 없다", async () => {
        serve({ verdicts: [violatedAt(["a.ts:1", "b.ts:2", "c.ts:3"])] });
        await openAt(`${HARNESS}&rule=one-place`);

        expect(await findPlaces()).toHaveLength(3);
        expect(await queryMore()).toBeNull();
      });
    });

    context("한 묶음이 열 줄을 넘는 경우", () => {
      it("열 줄만 보이고, 누르면 나머지를 보인다", async () => {
        serve({
          verdicts: Array.from({ length: 13 }, (_, index) =>
            verdict(`11-${28 - index}T08:00`),
          ),
        });
        await openAt(`${HARNESS}&rule=one-place`);
        expect(await findItems(KEPT)).toHaveLength(10);

        await userEvent.click(
          within(await findDetail()).getByRole("button", {
            name: "3번 더 보기",
          }),
        );
        expect(await findItems(KEPT)).toHaveLength(13);
      });
    });
  });

  context("프로젝트 둘에 글이 다르게 적힌 규칙인 경우", () => {
    it("프로젝트마다의 수와 글을 모두 보인다", async () => {
      serve({
        ruleProjects: [
          project("sample-shop"),
          project("sample-notes", {
            judgments: { violated: 0, kept: 4, notApplicable: 0, unknown: 0 },
            drifted: { part: 0, whole: 4 },
            text: "시험은 파일마다 둔다",
          }),
        ],
      });
      await openAt(`${HARNESS}&rule=one-place`);

      const [shop, notes] = await findItems(PROJECTS);
      expect(shop).toMatch(/^sample-shop.*위반3.*지킴2.*3\/5/);
      expect(notes).toMatch(/^sample-notes.*위반0.*지킴4.*0\/4/);
      const detail = within(await findDetail());
      expect(detail.getAllByText(TEXT)).toHaveLength(1);
      expect(detail.getAllByText("시험은 파일마다 둔다")).toHaveLength(1);
    });
  });

  context("프로젝트 둘에 같은 글이 적힌 규칙인 경우", () => {
    it("글을 한 번만 보인다", async () => {
      serve({
        ruleProjects: [project("sample-shop"), project("sample-notes")],
      });
      await openAt(`${HARNESS}&rule=one-place`);
      expect(await findItems(PROJECTS)).toHaveLength(2);

      expect(within(await findDetail()).getAllByText(TEXT)).toHaveLength(1);
    });
  });

  context("프로젝트의 [장치]에서 연 경우", () => {
    it("프로젝트마다의 줄이 없다", async () => {
      await openAt(`${DEVICES}&rule=one-place`);
      await findItems(VIOLATED);

      expect(await queryList(PROJECTS)).toBeNull();
    });
  });

  context("판정이 없는 규칙인 경우", () => {
    it("규칙의 글과 파일, 「판정 없음」만 보인다", async () => {
      server.use(
        ruleHandlers.detail("rule/never-judged", {
          ...DETAIL,
          row: UNJUDGED,
          verdicts: [],
          ruleProjects: [
            project("sample-shop", {
              judgments: { none: "no-record" },
              drifted: { part: 0, whole: 0 },
              file: "sample.md",
            }),
          ],
        }),
      );
      await openAt(`${HARNESS}&rule=never-judged`);
      expect(await within(await findDetail()).findByText(TEXT)).toBeDefined();

      const text = await detailText();
      expect(text).toContain("sample.md");
      expect(text).toContain("판정없음");
      for (const gone of ["위반비율", "어긋난브랜치", "위반한때", "지킨때"]) {
        expect(text).not.toContain(gone);
      }
    });
  });

  context("상세를 받지 못한 경우", () => {
    it("수는 표의 값으로 두고 까닭을 보이며, 다시 시도하면 채운다", async () => {
      server.use(ruleHandlers.failedDetail("rule/one-place"));
      await openAt(`${HARNESS}&rule=one-place`);
      const detail = within(await findDetail());

      expect(
        await detail.findByText("규칙의 상세를 받지 못했다"),
      ).toBeDefined();
      expect(await detailText()).toContain("위반3지킴2");

      await userEvent.click(detail.getByRole("button", { name: "다시 시도" }));
      expect(await findItems(VIOLATED)).toHaveLength(3);
    });
  });

  context("하네스와 프로젝트에서 저마다 연 경우", () => {
    it.each([
      [HARNESS, { days: "30", lastDay: LAST_DAY }],
      [DEVICES, { days: "30", lastDay: LAST_DAY, project: "sample-shop" }],
    ])("표와 같은 기간과 프로젝트로 부른다: %s", async (path, query) => {
      const asked: Record<string, string>[] = [];
      server.use(
        ruleHandlers.answeringDetail("rule/one-place", (search) => {
          asked.push(Object.fromEntries(search));

          return DETAIL;
        }),
      );
      await openAt(`${path}&days=30&rule=one-place`);
      await findItems(VIOLATED);

      expect(asked).toEqual([query]);
    });
  });

  describe("상세를 여닫는 주소", () => {
    context("상세가 열린 채 다른 규칙을 누르고 뒤로 간 경우", () => {
      it("둘째 규칙으로 바뀌었다가 상세가 닫힌 목록으로 돌아온다", async () => {
        await openAt(HARNESS);
        await findRowButton("one-place");
        const opened = window.history.length;
        await pick("one-place");
        await findTitle("one-place");
        expect(window.history.length).toBe(opened + 1);

        await pick("other-rule");
        await findTitle("other-rule");
        expect(window.history.length).toBe(opened + 1);
        expect(await detailText()).toContain("권장");

        act(() => window.history.back());
        await waitFor(() => {
          expect(queryDetail()).toBeNull();
        });
        expect(searchValue("rule")).toBeNull();
        expect(searchValue("kind")).toBe("rule");
      });
    });

    context("Esc를 친 경우", () => {
      it("지금 주소를 갈고 초점을 그 줄로 돌린다", async () => {
        await openAt(HARNESS);
        await pick("other-rule");
        await findTitle("other-rule");
        const opened = window.history.length;
        await userEvent.keyboard("{Escape}");

        await waitFor(() => {
          expect(queryDetail()).toBeNull();
        });
        expect(window.history.length).toBe(opened);
        expect(document.activeElement).toBe(await findRowButton("other-rule"));
      });
    });
  });
});
