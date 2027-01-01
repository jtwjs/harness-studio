import { describe, expect, it } from "vitest";
import type { Check, DayAction } from "@/shared/api";
import { context } from "@/shared/test/bdd.ts";
import { MARK_PAIR_GAP_X } from "../config/mark-sizes.ts";
import { type BoardCheck, placeBoardChecks } from "./board-checks.ts";
import type { BoardMade } from "./board-made.ts";
import { type BoardMark, placeBoardMarks } from "./board-marks.ts";
import type { BoardWindow } from "./board-window.ts";
import type { BoardAction, DayBoard } from "./day-board.ts";

const START_MS = Date.parse("2026-12-01T00:00:00.000Z");
const ROW_TOP_Y = 100;
const MARK = 13;
const COUNT_X = 16;

const isoAt = (second: number) =>
  new Date(START_MS + second * 1000).toISOString();

/** `second`에 시작해 60초 도는 셸 행동이다. */
const boardAction = (
  call: string,
  second: number,
  {
    lane = "implement",
    topY = ROW_TOP_Y,
    ...over
  }: Partial<Pick<BoardAction, "lane" | "topY"> & DayAction> = {},
): BoardAction => ({
  lane,
  topY,
  span: {
    call,
    startMs: START_MS + second * 1000,
    endMs: START_MS + (second + 60) * 1000,
    runEndMs: START_MS + (second + 60) * 1000,
  },
  action: {
    call,
    work: "a",
    agent: "a",
    delegated: null,
    message: call,
    startedAt: isoAt(second),
    endedAt: isoAt(second + 60),
    failed: false,
    waitedForUser: false,
    tool: "Bash",
    targetName: null,
    stage: "implement",
    stageSource: "record",
    blocks: [],
    nextCall: null,
    made: [],
    ...over,
  },
});
const check = (
  call: string | null,
  second: number,
  over: Partial<Check> = {},
): Check => ({
  source: "gate",
  name: "tests-pass",
  outcome: "blocked",
  reason: null,
  at: isoAt(second),
  call,
  ...over,
});

interface Scene {
  actions: BoardAction[];
  checks: Check[];
  made?: BoardMade[];
  /** 1초의 폭이다. */
  secondX?: number;
  workKey?: string | null;
  selectedCall?: string;
  viewX?: number;
}

const place = ({
  actions,
  checks,
  made = [],
  secondX = 1,
  workKey = null,
  selectedCall,
  viewX = Infinity,
}: Scene): { marks: BoardMark[]; placed: BoardCheck[] } => {
  const window: BoardWindow = {
    workKey,
    toX: (ms) => ((ms - START_MS) / 1000) * secondX,
    isVisible: (x, widthX) => x + widthX > 0 && x < viewX,
    isNear: (x, widthX) => x + widthX > 0 && x < viewX,
  };
  const board: DayBoard = {
    actions,
    stack: { instruction: { topY: 0, heightY: 45 }, lanes: [], heightY: 400 },
  };
  const { marks } = placeBoardMarks(actions, window, selectedCall);

  return {
    marks,
    placed: placeBoardChecks(checks, board, window, {
      marks,
      blocks: [],
      made,
      selectedCall,
    }).checks,
  };
};

const areaOf = ({ x, y, count }: Pick<BoardMark, "x" | "y" | "count">) => ({
  x: x - MARK / 2,
  endX: x + MARK / 2 + (count > 1 ? COUNT_X : 0),
  y: y - MARK / 2,
  endY: y + MARK / 2,
});
const countOverlaps = (items: Pick<BoardMark, "x" | "y" | "count">[]) => {
  const areas = items.map(areaOf);

  return areas.flatMap((one, index) =>
    areas
      .slice(index + 1)
      .filter(
        (other) =>
          one.x < other.endX &&
          other.x < one.endX &&
          one.y < other.endY &&
          other.y < one.endY,
      ),
  ).length;
};

describe("게이트의 표시", () => {
  context("결과가 다른 게이트가 떨어져 있는 경우", () => {
    const { placed } = place({
      actions: [boardAction("a-1", 0), boardAction("a-2", 300)],
      checks: [
        check("a-1", 30, { outcome: "passed" }),
        check("a-2", 310),
        check("a-2", 400, { name: "local-verify", outcome: "skipped" }),
        check("a-2", 540, { name: "gate", outcome: "error" }),
      ],
    });

    it("시작한 때에, 부른 행동의 위에, 이름과 결과의 모양으로 둔다", () => {
      expect(
        placed
          .toSorted((one, other) => one.x - other.x)
          .map(({ x, call, shape, name }) => [x, call, shape, name]),
      ).toEqual([
        [30, "a-1", "passed", "테스트 실행"],
        [310, "a-2", "blocked", "테스트 실행"],
        [400, "a-2", "skipped", "올리기 전 검증"],
        [540, "a-2", "skipped", "시작 준비"],
      ]);
      for (const { y } of placed) expect(y).toBeLessThan(ROW_TOP_Y);
    });

    it("막힘을 맨 위에 그린다", () => {
      expect(placed.at(-1)?.shape).toBe("blocked");
    });
  });

  context("부른 행동을 못 찾은 게이트인 경우", () => {
    it("두지 않는다", () => {
      const { placed } = place({
        actions: [boardAction("a-1", 0)],
        checks: [check(null, 30)],
      });

      expect(placed).toEqual([]);
    });
  });

  context("한 단계의 막힘이 가까이 모인 경우", () => {
    it("하나로 묶어 수를 세고, 마지막 행동을 열고, 이름을 뺀다", () => {
      const { placed } = place({
        actions: [boardAction("a-1", 0), boardAction("a-2", 10)],
        checks: [check("a-1", 1), check("a-1", 5), check("a-2", 12)],
        selectedCall: "a-1",
      });

      expect(placed).toHaveLength(1);
      expect(placed[0]).toMatchObject({
        count: 3,
        call: "a-2",
        name: null,
        isSelected: true,
      });
      expect(placed[0]?.checks).toHaveLength(3);
    });
  });

  context("통과에 건너뜀이나 오류가 섞여 모인 경우", () => {
    it.each([
      [["passed", "skipped"], "passed"],
      [["skipped", "skipped"], "skipped"],
      [["passed", "error"], "skipped"],
    ] as const)("%s의 묶음은 %s의 모양이다", (outcomes, shape) => {
      const { placed } = place({
        actions: [boardAction("a-1", 0)],
        checks: outcomes.map((outcome, index) =>
          check("a-1", index, { outcome }),
        ),
      });

      expect(placed.map((mark) => mark.shape)).toEqual([shape]);
    });
  });

  context("단계나 흐림이 다른 막힘이 가까운 경우", () => {
    it("묶지 않고, 고르지 않은 작업의 것은 흐리고 이름이 없다", () => {
      const { placed } = place({
        actions: [
          boardAction("a-1", 0),
          boardAction("b-1", 0, { work: "b", topY: ROW_TOP_Y + 28 }),
          boardAction("a-2", 0, { lane: "review", topY: 300 }),
        ],
        checks: [check("a-1", 1), check("b-1", 2), check("a-2", 3)],
        workKey: "a",
      });

      expect(
        placed.map(({ call, isDim, name }) => [call, isDim, name]).toSorted(),
      ).toEqual([
        ["a-1", false, "테스트 실행"],
        ["a-2", false, "테스트 실행"],
        ["b-1", true, null],
      ]);
    });
  });

  context("훅 막힘과 게이트 막힘이 같은 행동에 있는 경우", () => {
    const blocks = [{ hook: "sample-guard", again: false }];
    const actions = Array.from({ length: 24 }, (_, index) =>
      boardAction(`a-${String(index)}`, index * 70, {
        blocks: index % 2 === 0 ? blocks : [],
        topY: ROW_TOP_Y + (index % 3) * 28,
      }),
    );
    const checks = actions.map(({ action }, index) =>
      check(action.call, index * 70 + (index % 4)),
    );

    it.each([0.01, 0.1, 0.5, 1, 10])(
      "1초의 폭 %s에서 막힘을 모두 두고, 서로도 훅 막힘과도 겹치지 않고, 훅 막힘의 자리는 그대로다",
      (secondX) => {
        const alone = place({ actions, checks: [], secondX });
        const { marks, placed } = place({ actions, checks, secondX });

        expect(marks).toEqual(alone.marks);
        expect(placed.flatMap((mark) => mark.checks)).toHaveLength(24);
        expect(countOverlaps([...placed, ...marks])).toBe(
          countOverlaps(alone.marks),
        );
        for (const { hit, x, y } of placed) {
          expect(hit.x < x && x < hit.endX).toBe(true);
          expect(hit.y < y && y < hit.endY).toBe(true);
        }
      },
    );
  });

  context("훅 막힘을 피해 내려갈 자리에 커밋 표시가 있는 경우", () => {
    it("커밋 표시와도 겹치지 않게 둔다", () => {
      const scene = {
        actions: [
          boardAction("a-1", 0, {
            blocks: [{ hook: "sample-guard", again: false }],
          }),
        ],
        checks: [check("a-1", 2)],
      };
      const lowered = place(scene).placed[0];
      const commit: BoardMade = {
        id: "a-1 commit",
        call: "a-1",
        words: "커밋",
        name: null,
        count: 1,
        isCommit: true,
        isSelected: false,
        x: 2,
        y: lowered?.y ?? 0,
      };
      const { marks, placed } = place({ ...scene, made: [commit] });

      expect(placed).toHaveLength(1);
      expect(countOverlaps([...placed, ...marks, commit])).toBe(0);
    });
  });

  context("같은 훅에 또 막혀 둘로 그린 표시의 둘째 옆인 경우", () => {
    it("둘째 동그라미를 누르는 칸으로 덮지 않는다", () => {
      const { marks, placed } = place({
        actions: [
          boardAction("a-1", 0, {
            blocks: [{ hook: "sample-guard", again: false }],
          }),
          boardAction("a-2", 5, {
            blocks: [{ hook: "sample-guard", again: true }],
          }),
        ],
        checks: [check("a-2", 23)],
      });
      const [pair] = marks;
      const [stop] = placed;

      expect(pair?.isPaired).toBe(true);
      expect(stop?.x).toBe(pair ? pair.x + MARK_PAIR_GAP_X : null);
      expect(stop?.hit.y).toBeGreaterThanOrEqual((pair?.y ?? 0) + MARK / 2);
    });
  });

  context("보이는 창에서 먼 표시가 있는 경우", () => {
    it("빼고, 남은 표시의 자리는 바꾸지 않는다", () => {
      const scene = {
        actions: [boardAction("a-1", 0), boardAction("a-2", 300)],
        checks: [check("a-1", 1), check("a-2", 310)],
      };
      const near = place({ ...scene, viewX: 200 }).placed;

      expect(near.map(({ call }) => call)).toEqual(["a-1"]);
      expect(near[0]).toEqual(place(scene).placed[0]);
    });
  });
});
