import { describe, expect, it } from "bun:test";
import { context } from "../test/bdd.ts";
import { groupWorks } from "./works.ts";

type Input = Parameters<typeof groupWorks>[0];
type Call = Input["calls"][number];

const call = (
  id: string,
  atMs: number,
  over: Partial<Omit<Call, "call" | "atMs">> = {},
): Call => ({
  call: id,
  session: "sess-1",
  branch: "feature/a",
  delegated: null,
  atMs,
  ...over,
});

const group = (calls: Call[], over: Partial<Input> = {}) =>
  groupWorks({
    calls,
    trackOfCall: new Map(),
    titles: new Map(),
    baseBranches: ["main"],
    day: { fromMs: 0, toMs: 1000 },
    ...over,
  });

const keysOf = (calls: Call[], over: Partial<Input> = {}) =>
  Object.fromEntries(group(calls, over).workOf);

describe("한 프로젝트의 행동", () => {
  context("트랙을 모르는 세션 둘이 같은 브랜치에서 일한 경우", () => {
    it("맡긴 에이전트의 행동까지 작업 하나로 묶는다", () => {
      const { workOf, works } = group([
        call("a", 1),
        call("b", 2, { session: "sess-2" }),
        call("c", 3, { branch: "feature/other", delegated: { by: "a" } }),
        call("d", 4, { branch: null, delegated: { by: "c" } }),
      ]);

      expect(new Set(workOf.values())).toEqual(new Set(["b:feature/a"]));
      expect(workOf.size).toBe(4);
      expect(works).toEqual([
        {
          key: "b:feature/a",
          name: "feature/a",
          nameFrom: "branch",
          kind: "work",
          continuesBefore: false,
          continuesAfter: false,
        },
      ]);
    });
  });

  context("맡긴 행동을 못 찾는 경우", () => {
    it("그 행동의 브랜치로 묶는다", () => {
      expect(
        keysOf([
          call("a", 1, { delegated: { by: null } }),
          call("b", 2, { branch: "feature/b", delegated: { by: "nowhere" } }),
        ]),
      ).toEqual({ a: "b:feature/a", b: "b:feature/b" });
    });
  });

  context("트랙이 같고 브랜치가 다른 세션 둘인 경우", () => {
    it("작업 하나로 묶는다", () => {
      expect(
        keysOf(
          [call("a", 1), call("b", 2, { session: "sess-2", branch: "x" })],
          {
            trackOfCall: new Map([
              ["a", "sample"],
              ["b", "sample"],
            ]),
          },
        ),
      ).toEqual({ a: "t:sample", b: "t:sample" });
    });
  });

  context("트랙이 적히지 않은 행동이 섞인 경우", () => {
    it("같은 세션의 같은 브랜치에서 가까운 앞의 트랙을 쓰고, 앞이 없으면 뒤의 것을 쓴다", () => {
      expect(
        keysOf(
          [
            call("before", 1),
            call("one", 2),
            call("between", 3),
            call("two", 4),
            call("after", 5),
            call("other-branch", 6, { branch: "feature/b" }),
            call("other-session", 7, { session: "sess-2" }),
          ],
          {
            trackOfCall: new Map([
              ["one", "first"],
              ["two", "second"],
            ]),
          },
        ),
      ).toEqual({
        before: "t:first",
        one: "t:first",
        between: "t:first",
        two: "t:second",
        after: "t:second",
        "other-branch": "b:feature/b",
        "other-session": "b:feature/a",
      });
    });
  });

  context("기준 브랜치에서 일한 세션 둘인 경우", () => {
    it("세션마다 한 줄이고 세션이라고 표시한다", () => {
      const { works } = group([
        call("a", 1, { branch: "main" }),
        call("b", 2, { branch: "main", session: "sess-2" }),
      ]);

      expect(
        works.map(({ key, name, nameFrom, kind }) => [
          key,
          name,
          nameFrom,
          kind,
        ]),
      ).toEqual([
        ["s:sess-1", "main", "session", "session"],
        ["s:sess-2", "main", "session", "session"],
      ]);
    });
  });

  context("브랜치를 모르거나 브랜치 없이 연 폴더인 경우", () => {
    it("다른 세션과 합치지 않고 세션 번호를 이름으로 쓴다", () => {
      const { works } = group([
        call("a", 1, { branch: null }),
        call("b", 2, { branch: "HEAD", session: "sess-2" }),
        call("c", 3, { branch: "HEAD", session: "sess-3" }),
      ]);

      expect(works.map(({ key, name, kind }) => [key, name, kind])).toEqual([
        ["s:sess-1", "sess-1", "session"],
        ["s:sess-2", "sess-2", "session"],
        ["s:sess-3", "sess-3", "session"],
      ]);
    });
  });

  context("갈라 나온 브랜치의 앞 이름이 기록에 있거나 없는 경우", () => {
    it("있으면 그 작업에 넣고 없으면 따로 둔다", () => {
      expect(
        keysOf([
          call("a-be", 1, { branch: "feature/a--be", session: "sess-2" }),
          call("a", 2),
          call("a-deep", 3, { branch: "feature/a--be--x", session: "sess-3" }),
          call("b-be", 4, { branch: "feature/b--be", session: "sess-4" }),
        ]),
      ).toEqual({
        "a-be": "b:feature/a",
        a: "b:feature/a",
        "a-deep": "b:feature/a",
        "b-be": "b:feature/b--be",
      });
    });

    it("앞 이름의 브랜치가 트랙의 작업이면 그 트랙에 넣는다", () => {
      expect(
        keysOf(
          [
            call("a", 1),
            call("a-be", 2, { branch: "feature/a--be", session: "sess-2" }),
          ],
          {
            trackOfCall: new Map([["a", "sample"]]),
          },
        ),
      ).toEqual({ a: "t:sample", "a-be": "t:sample" });
    });
  });

  context(
    "이름이 적힌 트랙과 이름이 없는 트랙과 트랙을 모르는 작업인 경우",
    () => {
      it("차례로 이름 · 트랙 · 브랜치를 쓴다", () => {
        const { works } = group(
          [
            call("a", 1, { branch: "x" }),
            call("b", 2, { branch: "y" }),
            call("c", 3, { branch: "z" }),
          ],
          {
            trackOfCall: new Map([
              ["a", "named"],
              ["b", "nameless"],
            ]),
            titles: new Map([["named", "만든 이름"]]),
          },
        );

        expect(works.map(({ name, nameFrom }) => [name, nameFrom])).toEqual([
          ["만든 이름", "title"],
          ["nameless", "track"],
          ["z", "branch"],
        ]);
      });
    },
  );

  context("고른 날의 밖에도 행동이 있는 경우", () => {
    it("그날의 작업만 내고 앞뒤로 이어지는지 알린다", () => {
      const { works } = group(
        [
          call("a-1", 50),
          call("only-before", 60, { branch: "gone" }),
          call("a-2", 100),
          call("b-1", 150, { branch: "b" }),
          call("b-2", 200, { branch: "b" }),
        ],
        { day: { fromMs: 100, toMs: 200 } },
      );

      expect(
        works.map(({ key, continuesBefore, continuesAfter }) => [
          key,
          continuesBefore,
          continuesAfter,
        ]),
      ).toEqual([
        ["b:feature/a", true, false],
        ["b:b", false, true],
      ]);
    });
  });
});
