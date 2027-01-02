import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { dayAt, formatMoment } from "@/entities/day";
import { ruleHandlers } from "@/entities/rule/api/rule.msw.ts";
import type { RulesResponse, SceneSourceResponse } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { context } from "@/shared/test/bdd.ts";
import {
  hookDetail,
  HOOK_ROW,
  type Row,
  SCENE,
  type Scene,
} from "@/shared/test/rule-samples.ts";
import {
  LAST_DAY,
  SHOP,
  command,
  findDetail,
  openAt,
  piece,
  plainText,
  prepareApp,
  searchValue,
} from "./test/open-app.tsx";

const OPENED = "/devices?hook=sample-guard";
const GUARD: Row = { ...HOOK_ROW, id: "sample-guard" };
const NO_JUDGMENTS = { none: "no-record" } as const;
const LIST: RulesResponse = {
  project: null,
  days: 7,
  lastDay: LAST_DAY,
  recordedFrom: { blocks: "2026-11-05T00:00:00.000Z", violations: null },
  nextCounts: [{ next: "success", blocked: 3 }],
  noProjectBlocks: 0,
  noProjectViolations: 0,
  offListHooks: [],
  rows: [GUARD],
  judgments: { must: NO_JUDGMENTS, recommended: NO_JUDGMENTS },
  measured: {
    from: "2026-11-05T00:00:00.000Z",
    to: "2026-12-01T01:00:00.000Z",
    readAt: "2026-12-01T01:01:00.000Z",
  },
};

const START_MS = Date.parse("2026-11-30T03:00:00.000Z");
const MINUTE_MS = 60_000;

/** `minute`가 클수록 늦은 장면이다. 막은 패턴이 장면의 이름이다. */
const sceneOf = (
  name: string,
  minute: number,
  own: Partial<Scene> = {},
): Scene => ({
  ...SCENE,
  call: `call-${name}`,
  at: new Date(START_MS + minute * MINUTE_MS).toISOString(),
  project: "sample-shop",
  work: { key: "work-list", name: "목록 고치기", track: "order-list" },
  pattern: name,
  ruleValue: `sample-guard/${name}`,
  ...own,
});
const workOf = (name: string) => ({ key: name, name, track: null });
const momentOf = ({ at }: Scene) => formatMoment(Date.parse(at));

const sourceOf = (
  { call }: Scene,
  own: Partial<SceneSourceResponse> = {},
): SceneSourceResponse => ({
  call: call ?? "",
  blocked: command(`blocked ${call}`),
  said: piece("하나씩 고른다"),
  next: command(`after ${call}`),
  results: [],
  description: null,
  speech: null,
  ...own,
});

const serveScenes = (...scenes: Scene[]) =>
  server.use(
    ruleHandlers.detail("hook/sample-guard", { ...hookDetail(GUARD), scenes }),
  );

const findScenes = async () =>
  within(await findDetail()).findAllByRole("article");
const findScene = async (name: string) => {
  const found = (await findScenes()).find(({ textContent }) =>
    textContent.includes(name),
  );
  if (!found) throw new Error(`장면 ${name}이 보이지 않는다`);

  return found;
};
const toggleOf = (scene: HTMLElement) =>
  within(scene).getByRole("button", { name: /다음 차례/ });
const toggle = async (name: string) =>
  userEvent.click(toggleOf(await findScene(name)));
const isOpen = async (name: string) =>
  toggleOf(await findScene(name)).getAttribute("aria-expanded") === "true";
const sceneText = async (name: string) => plainText(await findScene(name));
const pressInDetail = async (name: string | RegExp) =>
  userEvent.click(
    await within(await findDetail()).findByRole("button", { name }),
  );
const settle = () =>
  act(() => new Promise<void>((done) => setTimeout(done, 50)));

prepareApp();

describe("[장치]의 막힌 장면", () => {
  beforeEach(() => {
    server.use(ruleHandlers.list(LIST));
  });

  describe("접힌 장면", () => {
    context("셸 명령 · 파일 고치기 · 패턴 없는 거절이 막힌 경우", () => {
      it("때와 작업, 도구와 끝 이름과 패턴, 다음 차례만 보이고 원문을 부르지 않는다", async () => {
        const asked: string[] = [];
        const shell = sceneOf("pattern-a", 3, {
          next: "blocked-again",
          nextPattern: "pattern-z",
          after: "still-blocked",
        });
        const file = sceneOf("pattern-b", 2, {
          tool: "Edit",
          targetName: "filter.ts",
          work: workOf("쿠폰 넣기"),
        });
        const plain = sceneOf("", 1, {
          tool: null,
          work: null,
          next: "no-record",
        });
        serveScenes(shell, file, plain);
        server.use(
          ruleHandlers.source("call-pattern-a", sourceOf(shell), (call) =>
            asked.push(call),
          ),
          ruleHandlers.source("call-pattern-b", sourceOf(file), (call) =>
            asked.push(call),
          ),
        );
        await openAt(OPENED);
        await findScenes();
        await pressInDetail(/^모두/);

        expect((await findScenes()).map(plainText)).toEqual(
          [
            `${momentOf(shell)}목록고치기order-list명령pattern-a다음차례또막힘pattern-z·끝내막힘`,
            `${momentOf(file)}쿠폰넣기고치기filter.tspattern-b다음차례통과`,
            `${momentOf(plain)}작업모름도구모름상세없음다음차례기록없음`,
          ].map((text) => text.replaceAll(/\s/g, "")),
        );
        await settle();
        expect(asked).toEqual([]);
      });
    });

    context("누르고 다시 누른 경우", () => {
      it("그 장면만 펼치고 접으며, 지금 주소에 적고 지운다", async () => {
        serveScenes(
          sceneOf("pattern-a", 2),
          sceneOf("pattern-b", 1, { work: workOf("쿠폰 넣기") }),
        );
        server.use(
          ruleHandlers.source(
            "call-pattern-a",
            sourceOf(sceneOf("pattern-a", 2)),
          ),
        );
        await openAt(OPENED);
        expect(await isOpen("pattern-a")).toBe(false);
        expect(await isOpen("pattern-b")).toBe(false);
        const opened = window.history.length;

        await toggle("pattern-a");
        expect(await isOpen("pattern-a")).toBe(true);
        expect(await isOpen("pattern-b")).toBe(false);
        expect(searchValue("scene")).toContain("call-pattern-a");

        await toggle("pattern-a");
        expect(await isOpen("pattern-a")).toBe(false);
        expect(searchValue("scene")).toBeNull();
        expect(window.history.length).toBe(opened);
      });
    });
  });

  describe("장면의 작업 이름", () => {
    context("작업을 아는 장면과 모르는 장면인 경우", () => {
      it("타임라인의 그 행동으로 가는 링크다", async () => {
        const known = sceneOf("pattern-a", 2);
        const unknown = sceneOf("pattern-b", 1, { work: null });
        serveScenes(known, unknown);
        await openAt(OPENED);

        const linkOf = async (name: string, text: string) => {
          const link = within(
            await findScene(name),
          ).getByRole<HTMLAnchorElement>("link", { name: text });
          const { pathname, searchParams } = new URL(link.href);

          return { pathname, ...Object.fromEntries(searchParams) };
        };
        expect(await linkOf("pattern-a", "목록 고치기")).toEqual({
          pathname: SHOP,
          day: dayAt(Date.parse(known.at)),
          work: "work-list",
          action: "call-pattern-a",
        });
        expect(await linkOf("pattern-b", "작업 모름")).toEqual({
          pathname: SHOP,
          day: dayAt(Date.parse(unknown.at)),
          work: "all",
          action: "call-pattern-b",
        });
      });
    });

    context("부른 번호나 프로젝트를 모르는 경우", () => {
      it("링크가 아니다", async () => {
        serveScenes(
          sceneOf("pattern-a", 2, { call: null }),
          sceneOf("pattern-b", 1, {
            project: null,
            work: workOf("쿠폰 넣기"),
          }),
        );
        await openAt(OPENED);

        expect(await sceneText("pattern-a")).toContain("목록고치기");
        expect(await sceneText("pattern-b")).toContain("쿠폰넣기");
        for (const scene of await findScenes()) {
          expect(within(scene).queryByRole("link")).toBeNull();
        }
      });
    });
  });

  describe("보일 장면 고르기", () => {
    const again = { next: "blocked-again", nextPattern: "pattern-z" } as const;
    const namesOf = async () =>
      (await findScenes()).map(
        ({ textContent }) => /scene-\d+/.exec(textContent)?.[0],
      );
    const isPressed = async (name: string) =>
      (
        await within(await findDetail()).findByRole("button", { name })
      ).getAttribute("aria-pressed") === "true";

    context("또 막힌 장면이 있는 경우", () => {
      it("또 막힌 것부터 작업마다 마지막 하나를 보이고, 나머지는 눌러 편다", async () => {
        serveScenes(
          sceneOf("scene-6", 6),
          sceneOf("scene-5", 5, again),
          sceneOf("scene-4", 4, { ...again, work: workOf("쿠폰 넣기") }),
          sceneOf("scene-3", 3, again),
          sceneOf("scene-2", 2, again),
        );
        await openAt(OPENED);

        expect(await namesOf()).toEqual(["scene-5", "scene-4"]);
        expect(await isPressed("또 막힘 4")).toBe(true);

        await pressInDetail("2번 더 보기");
        expect(await namesOf()).toEqual([
          "scene-5",
          "scene-3",
          "scene-2",
          "scene-4",
        ]);

        await pressInDetail("모두 5");
        expect(await isPressed("모두 5")).toBe(true);
        expect((await namesOf())[0]).toBe("scene-6");
      });
    });

    context("또 막힌 장면이 없는 경우", () => {
      it("모두를 고른 채로 열고, 작업을 모르는 장면은 저마다 보인다", async () => {
        serveScenes(
          sceneOf("scene-3", 3, { work: null }),
          sceneOf("scene-2", 2),
          sceneOf("scene-1", 1, { work: null }),
        );
        await openAt(OPENED);

        expect(await namesOf()).toEqual(["scene-3", "scene-2", "scene-1"]);
        expect(await isPressed("모두 3")).toBe(true);
        expect(await isPressed("또 막힘 0")).toBe(false);
      });
    });

    context("작업이 마흔다섯인 경우", () => {
      it("스물씩 더 보인다", async () => {
        serveScenes(
          ...Array.from({ length: 45 }, (_, index) =>
            sceneOf(`scene-${index}`, 60 - index, {
              work: workOf(`일 ${index}`),
            }),
          ),
        );
        await openAt(OPENED);
        expect(await findScenes()).toHaveLength(20);

        await pressInDetail("작업 25개 더 보기");
        expect(await findScenes()).toHaveLength(40);
        await pressInDetail("작업 5개 더 보기");
        expect(await findScenes()).toHaveLength(45);
        expect(
          within(await findDetail()).queryByRole("button", {
            name: /더 보기$/,
          }),
        ).toBeNull();
      });
    });

    context("가려진 장면을 가리키는 주소로 연 경우", () => {
      it("그 장면을 펼친 채로 보인다", async () => {
        const hidden = sceneOf("scene-1", 1);
        serveScenes(
          sceneOf("scene-3", 3, again),
          sceneOf("scene-2", 2),
          hidden,
        );
        server.use(ruleHandlers.source("call-scene-1", sourceOf(hidden)));
        await openAt(OPENED);
        await pressInDetail("모두 3");
        await pressInDetail("2번 더 보기");
        await toggle("scene-1");
        const address = window.location.pathname + window.location.search;
        cleanup();
        await openAt(address);

        await waitFor(async () => {
          expect(await isOpen("scene-1")).toBe(true);
        });
      });
    });

    context("고른 기간에 장면이 없는 경우", () => {
      it("장면이 있을 때 두는 「막힌 장면」 칸을 두지 않는다", async () => {
        serveScenes(sceneOf("scene-1", 1));
        await openAt(OPENED);
        await findScenes();
        expect(within(await findDetail()).getByText("막힌 장면")).toBeDefined();

        cleanup();
        serveScenes();
        await openAt(OPENED);
        await settle();
        expect(within(await findDetail()).queryByText("막힌 장면")).toBeNull();
      });
    });
  });

  describe("펼친 장면", () => {
    const first = sceneOf("pattern-a", 2);
    const second = sceneOf("pattern-b", 1, { work: workOf("쿠폰 넣기") });

    context("셸 명령이 막힌 경우", () => {
      it("막힌 행동과 보인 글과 다음 행동을 보인다", async () => {
        serveScenes(first);
        server.use(ruleHandlers.source("call-pattern-a", sourceOf(first)));
        await openAt(OPENED);
        await toggle("pattern-a");
        await within(await findScene("pattern-a")).findByText(
          "blocked call-pattern-a",
        );

        const text = await sceneText("pattern-a");
        const places = [
          "막힌행동",
          "blockedcall-pattern-a",
          "보인글",
          "하나씩고른다",
          "다음행동",
          "aftercall-pattern-a",
        ].map((part) => text.indexOf(part));
        expect(places).not.toContain(-1);
        expect(places).toEqual(places.toSorted((a, b) => a - b));
      });
    });

    context("파일 쓰기가 막히고 파일 고치기가 이어진 경우", () => {
      it("도구와 경로만 보이고, 누르면 내용을 폈다 접는다", async () => {
        serveScenes(first);
        server.use(
          ruleHandlers.source(
            "call-pattern-a",
            sourceOf(first, {
              blocked: {
                tool: "Write",
                kind: "write",
                path: "src/list/filter.ts",
                content: piece("written content"),
              },
              next: {
                tool: "Edit",
                kind: "edit",
                path: "src/list/sort.ts",
                before: piece("old content"),
                after: piece("new content"),
              },
            }),
          ),
        );
        await openAt(OPENED);
        await toggle("pattern-a");
        const scene = within(await findScene("pattern-a"));
        expect(await scene.findByText("src/list/filter.ts")).toBeDefined();
        expect(scene.getByText("src/list/sort.ts")).toBeDefined();
        expect(scene.queryByText("written content")).toBeNull();
        expect(scene.queryByText("new content")).toBeNull();

        await userEvent.click(
          scene.getByRole("button", { name: /^내용 보기/ }),
        );
        expect(scene.getByText("written content")).toBeDefined();
        await userEvent.click(scene.getByRole("button", { name: "내용 접기" }));
        expect(scene.queryByText("written content")).toBeNull();
      });
    });

    context("막힌 명령이 열여덟 줄인 경우", () => {
      it("여덟 줄을 보이고, 누르면 나머지를 편다", async () => {
        serveScenes(first);
        const lines = Array.from({ length: 18 }, (_, at) => `line-${at + 1};`);
        server.use(
          ruleHandlers.source(
            "call-pattern-a",
            sourceOf(first, { blocked: command(lines.join("\n")) }),
          ),
        );
        await openAt(OPENED);
        await toggle("pattern-a");
        await pressableRest();
        expect(await sceneText("pattern-a")).toContain("line-8;");
        expect(await sceneText("pattern-a")).not.toContain("line-9;");

        await pressInDetail("나머지 10줄 보기");
        expect(await sceneText("pattern-a")).toContain("line-18;");
      });

      const pressableRest = async () =>
        within(await findScene("pattern-a")).findByRole("button", {
          name: "나머지 10줄 보기",
        });
    });

    context("글이 8,000자에서 잘린 경우", () => {
      it("앞부분만이라는 것과 전체 글자 수를 적는다", async () => {
        serveScenes(first);
        server.use(
          ruleHandlers.source(
            "call-pattern-a",
            sourceOf(first, {
              blocked: {
                tool: "Bash",
                kind: "command",
                command: { text: "a".repeat(8000), length: 12_480, cut: true },
              },
            }),
          ),
        );
        await openAt(OPENED);
        await toggle("pattern-a");

        expect(
          await within(await findScene("pattern-a")).findByText(
            "앞 8,000자만 보인다. 전체는 12,480자다",
          ),
        ).toBeDefined();
      });
    });

    context("보인 글이나 다음 행동이 기록에 없는 경우", () => {
      it.each([
        ["none", "막힌 뒤에 한 행동이 기록에 없다"],
        ["running", "막힌 뒤에 한 행동이 아직 없다"],
        ["user-interrupted", "막힌 뒤에 사용자가 먼저 말했다"],
      ] as const)("그렇다고 적는다: %s", async (none, words) => {
        serveScenes({ ...first, next: none });
        server.use(
          ruleHandlers.source(
            "call-pattern-a",
            sourceOf(first, { said: { none: "no-record" }, next: { none } }),
          ),
        );
        await openAt(OPENED);
        await toggle("pattern-a");
        const scene = within(await findScene("pattern-a"));

        expect(await scene.findByText(words)).toBeDefined();
        expect(scene.getByText("보인 글의 기록 없음")).toBeDefined();
      });
    });

    context("부른 번호가 없거나 세션 기록에서 찾지 못한 경우", () => {
      it("서로 다른 까닭을 보이고 장면의 다른 값은 그대로다", async () => {
        serveScenes({ ...first, call: null }, second);
        server.use(ruleHandlers.missingSource("call-pattern-b"));
        await openAt(OPENED);

        await toggle("pattern-a");
        expect(
          await within(await findScene("pattern-a")).findByText(
            "부른 번호가 없어 원문을 찾지 못했다",
          ),
        ).toBeDefined();
        expect(await sceneText("pattern-a")).toContain(
          "명령pattern-a다음차례통과",
        );

        await toggle("pattern-b");
        expect(
          await within(await findScene("pattern-b")).findByText(
            "세션 기록에서 원문을 찾지 못했다",
          ),
        ).toBeDefined();
        expect(await sceneText("pattern-b")).toContain(
          "명령pattern-b다음차례통과",
        );
      });
    });

    context("접었다 펴거나 다른 장면을 보고 돌아온 경우", () => {
      it("앞에 받은 글이 기다림 없이 보이고 다시 부르지 않는다", async () => {
        const asked: string[] = [];
        serveScenes(first, second);
        server.use(
          ruleHandlers.source("call-pattern-a", sourceOf(first), (call) =>
            asked.push(call),
          ),
          ruleHandlers.source("call-pattern-b", sourceOf(second), (call) =>
            asked.push(call),
          ),
        );
        const text = "blocked call-pattern-a";
        await openAt(OPENED);
        await toggle("pattern-a");
        await within(await findScene("pattern-a")).findByText(text);
        await toggle("pattern-a");
        expect(screen.queryByText(text)).toBeNull();
        await toggle("pattern-a");
        expect(screen.getByText(text)).toBeDefined();

        await toggle("pattern-b");
        await screen.findByText("blocked call-pattern-b");
        expect(await isOpen("pattern-a")).toBe(false);
        await toggle("pattern-a");
        expect(screen.getByText(text)).toBeDefined();
        await settle();
        expect(asked).toEqual(["call-pattern-a", "call-pattern-b"]);
      });
    });

    context("상세에서는 「진행 중」이던 장면의 답에 결과가 온 경우", () => {
      it("그 결과를 보이고 상세를 한 번만 다시 부르며, 펼친 채로 둔다", async () => {
        let details = 0;
        const running = { ...first, next: "running" } as const;
        server.use(
          ruleHandlers.answeringDetail("hook/sample-guard", () => {
            details += 1;

            return { ...hookDetail(GUARD), scenes: [running] };
          }),
          ruleHandlers.source(
            "call-pattern-a",
            sourceOf(first, {
              results: [
                {
                  ruleValue: "other-guard/pattern-q",
                  next: "blocked-other",
                  nextPattern: null,
                },
                {
                  ruleValue: running.ruleValue,
                  next: "success",
                  nextPattern: null,
                },
              ],
            }),
          ),
        );
        await openAt(OPENED);
        expect(await sceneText("pattern-a")).toContain("다음차례진행중");
        expect(details).toBe(1);

        await toggle("pattern-a");
        await waitFor(async () => {
          expect(await sceneText("pattern-a")).toContain("다음차례통과");
        });
        await waitFor(() => {
          expect(details).toBe(2);
        });
        await settle();
        expect(details).toBe(2);
        expect(await sceneText("pattern-a")).toContain("다음차례통과");
        expect(await isOpen("pattern-a")).toBe(true);
      });
    });

    context("원문을 두 번 받지 못한 경우", () => {
      it("그 장면에만 저마다의 까닭을 보이고, 다시 시도하면 글이 보인다", async () => {
        serveScenes(first, second);
        server.use(
          ruleHandlers.unreachableSource("call-pattern-a"),
          ruleHandlers.oddSource("call-pattern-a"),
          ruleHandlers.source("call-pattern-a", sourceOf(first)),
        );
        await openAt(OPENED);
        const other = await sceneText("pattern-b");
        await toggle("pattern-a");
        const scene = within(await findScene("pattern-a"));
        expect(await scene.findByText("원문을 받지 못했다")).toBeDefined();
        expect(await scene.findByText(/^서버가 답하지 않는다/)).toBeDefined();
        expect(await sceneText("pattern-b")).toBe(other);
        expect(plainText(await findDetail())).toContain("막음3돈횟수40");

        await pressInDetail("다시 시도");
        expect(
          await scene.findByText(/^서버와 화면의 버전이 다르다/),
        ).toBeDefined();
        expect(await sceneText("pattern-b")).toBe(other);

        await pressInDetail("다시 시도");
        expect(await scene.findByText("blocked call-pattern-a")).toBeDefined();
      });
    });

    context("다른 창에 갔다가 돌아온 경우", () => {
      it("목록과 상세만 한 번씩 다시 부르고 장면은 펼친 채로 둔다", async () => {
        const asked = { list: 0, detail: 0, source: 0 };
        server.use(
          ruleHandlers.answeringList(() => {
            asked.list += 1;

            return LIST;
          }),
          ruleHandlers.answeringDetail("hook/sample-guard", () => {
            asked.detail += 1;

            return { ...hookDetail(GUARD), scenes: [first] };
          }),
          ruleHandlers.source("call-pattern-a", sourceOf(first), () => {
            asked.source += 1;
          }),
        );
        await openAt(OPENED);
        await toggle("pattern-a");
        await screen.findByText("blocked call-pattern-a");
        await settle();
        const before = { ...asked };
        act(() => {
          window.dispatchEvent(new Event("focus"));
        });
        expect(screen.getByText("blocked call-pattern-a")).toBeDefined();
        await waitFor(() => {
          expect(asked.detail).toBe(before.detail + 1);
        });
        await settle();

        expect(asked).toEqual({
          list: before.list + 1,
          detail: before.detail + 1,
          source: 1,
        });
        expect(await isOpen("pattern-a")).toBe(true);
        expect(screen.getByText("blocked call-pattern-a")).toBeDefined();
      });
    });
  });
});
