import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type {
  RuleDetailResponse,
  RuleReasonsResponse,
  RulesResponse,
} from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";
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

const REASON = "주석이 <b>아래 줄</b>의 일을 | 되풀이한다";
const NO_REASON = "까닭 기록 없음";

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
const REASONS: RuleReasonsResponse["reasons"] = [
  { call: "judge-11-30T14:20", place: "src/a.test.ts:52", reason: REASON },
];
const LIST: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: null, violations: at("11-05T00:00") },
  nextCounts: [],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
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

  const serveReasons = (reasons: RuleReasonsResponse["reasons"]) =>
    server.use(ruleHandlers.reasons("one-place", { reasons }));

  beforeEach(() => {
    serveReasons(REASONS);
    server.use(
      ruleHandlers.reasons("other-rule", { reasons: [] }),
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

    it("위반은 때 · 작업 · 브랜치와 자리, 자리마다의 까닭을 새것부터 적는다", async () => {
      await openAt(`${HARNESS}&rule=one-place`);
      await within(await findDetail()).findByText(REASON);

      expect(await findItems(VIOLATED)).toEqual([
        "11-3014:20결제고치기feature/paysrc/a.test.ts:52주석이<b>아래줄</b>의일을|되풀이한다src/b.test.ts:8까닭기록없음",
        "11-2911:00작업모름feature/11-29T11:00자리기록없음까닭기록없음",
        "11-2809:05작업모름src/c.test.ts:3까닭기록없음",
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

      const branch = within(await findList(VIOLATED)).getByText("feature/pay");
      expect(branch.closest("[title]")?.getAttribute("title")).toBe(
        "feature/pay",
      );
    });

    context("한 때의 자리가 다섯인 경우", () => {
      const FIVE = ["a.ts:1", "b.ts:2", "c.ts:3", "d.ts:4", "e.ts:5"];
      const withReason = FIVE.map((place) => `${place}까닭:${place}`);
      const reasons = FIVE.map((place) => ({
        call: "judge-11-30T14:20",
        place,
        reason: `까닭: ${place}`,
      }));
      const unfold = async () =>
        userEvent.click(
          await within(await findDetail()).findByRole("button", {
            name: "2곳 더 보기",
          }),
        );

      beforeEach(() => {
        serve({ verdicts: [violatedAt(FIVE)] });
        serveReasons(reasons);
      });

      it("자리와 까닭을 셋만 보이고, 누르면 나머지를 보인다", async () => {
        await openAt(`${HARNESS}&rule=one-place`);
        await within(await findDetail()).findByText("까닭: a.ts:1");
        expect(await findPlaces()).toEqual(withReason.slice(0, 3));

        await unfold();
        expect(await findPlaces()).toEqual(withReason);
        expect(await queryMore()).toBeNull();
      });

      context("까닭을 기다리는 동안 편 경우", () => {
        it("까닭이 온 뒤에도 펴 있다", async () => {
          const { promise: released, resolve: release } =
            Promise.withResolvers<void>();
          server.use(
            ruleHandlers.heldReasons(released, "one-place", { reasons }),
          );
          await openAt(`${HARNESS}&rule=one-place`);
          await unfold();
          expect(await findPlaces()).toEqual(FIVE);

          release();
          await within(await findDetail()).findByText("까닭: a.ts:1");
          expect(await findPlaces()).toEqual(withReason);
        });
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

  describe("위반한 까닭", () => {
    context("까닭이 아직 오지 않은 경우", () => {
      it("수와 자리를 먼저 보이고, 없다고 적지 않는다", async () => {
        server.use(
          ruleHandlers.heldReasons(new Promise(() => {}), "one-place", {
            reasons: REASONS,
          }),
        );
        await openAt(`${HARNESS}&rule=one-place`);
        expect(await findItems(VIOLATED)).toHaveLength(3);

        const text = await detailText();
        expect(text).toContain("어긋난브랜치3/5");
        expect(text).toContain("src/a.test.ts:52");
        expect(text).not.toContain("까닭기록없음");
      });
    });

    context("까닭을 받지 못한 경우", () => {
      it("자리를 그대로 두고 알리며, 「다시 시도」로 까닭을 채운다", async () => {
        server.use(ruleHandlers.failedReasons("one-place"));
        await openAt(`${HARNESS}&rule=one-place`);
        const detail = within(await findDetail());
        expect(await detail.findByText("까닭을 받지 못했다")).toBeDefined();
        expect(await findItems(VIOLATED)).toHaveLength(3);
        expect(await detailText()).toContain("src/a.test.ts:52");
        expect(detail.queryByText(NO_REASON)).toBeNull();

        await userEvent.click(
          detail.getByRole("button", { name: "다시 시도" }),
        );
        expect(await detail.findByText(REASON)).toBeDefined();
        expect(detail.queryByText("까닭을 받지 못했다")).toBeNull();
      });
    });

    context("두 판정이 같은 자리를 위반한 경우", () => {
      it("저마다 그 판정의 까닭을 보인다", async () => {
        const place = "src/a.test.ts:52";
        serve({
          verdicts: ["11-30T14:20", "11-29T11:00"].map((time) =>
            verdict(time, { result: "violated", places: [place] }),
          ),
        });
        serveReasons([
          { call: "judge-11-29T11:00", place, reason: "먼저의 까닭" },
          { call: "judge-11-30T14:20", place, reason: "나중의 까닭" },
        ]);
        await openAt(`${HARNESS}&rule=one-place`);
        await within(await findDetail()).findByText("나중의 까닭");

        const [late, early] = await findItems(VIOLATED);
        expect(late).toContain("나중의까닭");
        expect(early).toContain("먼저의까닭");
      });
    });

    context("새 위반이 까닭보다 먼저 온 경우", () => {
      const place = "src/new.test.ts:9";
      const addViolation = () => {
        serve({
          verdicts: [
            verdict("11-30T15:00", { result: "violated", places: [place] }),
            verdict("11-30T14:20", {
              result: "violated",
              places: ["src/a.test.ts:52"],
            }),
          ],
        });
        const [source] = FakeEventSource.live;
        act(() => {
          source?.connect();
          source?.send(
            JSON.stringify({ projects: ["sample-shop"], listChanged: false }),
          );
        });
      };
      const openReceived = async () => {
        await openAt(`${HARNESS}&rule=one-place`);
        const detail = within(await findDetail());
        await detail.findByText(REASON);

        return detail;
      };

      context("까닭이 늦게 온 경우", () => {
        it("오기 전에는 없다고 적지 않고, 온 뒤에 채운다", async () => {
          const { promise: released, resolve: release } =
            Promise.withResolvers<void>();
          const detail = await openReceived();
          server.use(
            ruleHandlers.heldReasons(released, "one-place", {
              reasons: [
                ...REASONS,
                { call: "judge-11-30T15:00", place, reason: "새 까닭" },
              ],
            }),
          );
          addViolation();

          await waitFor(async () =>
            expect(await detailText()).toContain(place),
          );
          expect(detail.getByText(REASON)).toBeDefined();
          expect(detail.queryByText(NO_REASON)).toBeNull();

          release();
          expect(await detail.findByText("새 까닭")).toBeDefined();
          expect(detail.queryByText(NO_REASON)).toBeNull();
        });
      });

      context("까닭을 받지 못한 경우", () => {
        it("새 자리에만 받지 못했다고 적는다", async () => {
          const detail = await openReceived();
          server.use(ruleHandlers.failedReasons("one-place"));
          addViolation();

          await waitFor(() =>
            expect(detail.getAllByText("까닭을 받지 못했다")).toHaveLength(1),
          );
          const [added, known] = await findItems(VIOLATED);
          expect(added).toContain(`${place}까닭을받지못했다`);
          expect(known).toContain(plainText(detail.getByText(REASON)));
          expect(detail.queryByText(NO_REASON)).toBeNull();
        });
      });
    });

    context("위반한 판정이 없는 경우", () => {
      it("까닭을 부르지 않는다", async () => {
        const asked: string[] = [];
        server.use(
          ruleHandlers.reasons("one-place", { reasons: [] }, (query) =>
            asked.push(query.toString()),
          ),
        );
        serve({ verdicts: [verdict("11-27T08:00")] });
        await openAt(`${HARNESS}&rule=one-place`);
        expect(await findItems(KEPT)).toHaveLength(1);

        expect(asked).toEqual([]);
      });
    });

    context("기간을 30일로 고른 경우", () => {
      it("상세와 같은 기간으로 한 번 부른다", async () => {
        const asked: URLSearchParams[] = [];
        server.use(
          ruleHandlers.reasons("one-place", { reasons: REASONS }, (query) =>
            asked.push(query),
          ),
        );
        await openAt(`${HARNESS}&days=30&rule=one-place`);
        await within(await findDetail()).findByText(REASON);

        expect(
          asked.map((query) => [query.get("days"), query.get("lastDay")]),
        ).toEqual([["30", LAST_DAY]]);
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
    it("수는 표의 값으로 두고 까닭을 보이며, 「다시 시도」로 상세를 채운다", async () => {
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
