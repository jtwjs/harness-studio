import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { stageActions } from "./action-stages.ts";

type Input = Parameters<typeof stageActions>[0];
type Call = Input["calls"][number];
type Line = Input["hookLines"][number];

const call = (id: string, over: Partial<Omit<Call, "call">> = {}): Call => ({
  call: id,
  session: "sess-1",
  delegated: null,
  ...over,
});
const line = (
  id: string,
  stage: string | null,
  over: Partial<Omit<Line, "call" | "stage">> = {},
): Line => ({ call: id, stage, stageBy: "script", atMs: 0, ...over });

const stagesOf = (calls: Call[], hookLines: Line[]) =>
  [...stageActions({ calls, hookLines })].map(
    ([id, { stage, stageSource }]) => [id, stage, stageSource],
  );

describe("행동의 단계", () => {
  context("훅 기록의 줄에 단계가 적힌 경우", () => {
    it("적힌 글자마다 정한 열쇠를 낸다", () => {
      const words = [
        ["설계", "design"],
        ["계획", "plan"],
        ["구현", "implement"],
        ["리뷰", "review"],
        ["회고", "retro"],
        ["마무리", "wrap-up"],
        ["단계 밖", "outside"],
        ["모름", "unknown"],
        ["새 단계", "unknown"],
      ] as const;

      expect(
        stagesOf(
          words.map(([word]) => call(word)),
          words.map(([word]) => line(word, word)),
        ),
      ).toEqual(words.map(([word, key]) => [word, key, "record"]));
    });
  });

  context("단계를 적은 두 글이 어긋난 줄인 경우", () => {
    it("모름으로 두고 앞에서 잇지 않는다", () => {
      expect(
        stagesOf(
          [call("a"), call("b")],
          [line("a", "계획"), line("b", "구현", { stageBy: "conflict" })],
        ),
      ).toEqual([
        ["a", "plan", "record"],
        ["b", "unknown", "record"],
      ]);
    });
  });

  context("줄이 없거나 줄에 단계 칸이 없는 경우", () => {
    it("같은 세션의 바로 앞 행동에서 잇고, 앞이 없거나 모르면 모름으로 둔다", () => {
      expect(
        stagesOf(
          [
            call("first"),
            call("a"),
            call("no-line"),
            call("other-session", { session: "sess-2" }),
            call("no-stage"),
            call("unknown"),
            call("after-unknown"),
          ],
          [line("a", "구현"), line("no-stage", null), line("unknown", "모름")],
        ),
      ).toEqual([
        ["first", "unknown", "none"],
        ["a", "implement", "record"],
        ["no-line", "implement", "carried"],
        ["other-session", "unknown", "none"],
        ["no-stage", "implement", "carried"],
        ["unknown", "unknown", "record"],
        ["after-unknown", "unknown", "none"],
      ]);
    });
  });

  context("맡긴 에이전트의 줄이 맡긴 행동과 다른 단계인 경우", () => {
    it("맡긴 행동의 단계를 끝까지 올라가 쓰고, 본 에이전트가 거기서 잇지 않는다", () => {
      expect(
        stagesOf(
          [
            call("ask"),
            call("main-next"),
            call("child", { delegated: { by: "ask" } }),
            call("grandchild", { delegated: { by: "child" } }),
            call("main-last"),
          ],
          [
            line("ask", "구현"),
            line("main-next", "회고"),
            line("child", "리뷰"),
            line("grandchild", "리뷰"),
          ],
        ),
      ).toEqual([
        ["ask", "implement", "record"],
        ["main-next", "retro", "record"],
        ["child", "implement", "delegated"],
        ["grandchild", "implement", "delegated"],
        ["main-last", "retro", "carried"],
      ]);
    });
  });

  context("맡긴 행동을 못 찾는 경우", () => {
    it("스스로의 줄을 쓰지 않고 모름으로 둔다", () => {
      expect(
        stagesOf(
          [
            call("a", { delegated: { by: null } }),
            call("b", { delegated: { by: "nowhere" } }),
          ],
          [line("a", "구현"), line("b", "구현")],
        ),
      ).toEqual([
        ["a", "unknown", "none"],
        ["b", "unknown", "none"],
      ]);
    });
  });

  context("같은 행동의 줄이 여럿이고 단계가 갈리는 경우", () => {
    it("단계가 적힌 줄 가운데 가장 이른 것을 쓴다", () => {
      expect(
        stagesOf(
          [call("a")],
          [
            line("a", "리뷰", { atMs: 3 }),
            line("a", "계획", { atMs: 2 }),
            line("a", null, { atMs: 1 }),
          ],
        ),
      ).toEqual([["a", "plan", "record"]]);
    });
  });
});
