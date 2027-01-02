import { formatClock } from "@/entities/day";
import type { DayAction } from "@/shared/api";

import { MARK_COUNT_X } from "../config/mark-sizes.ts";
import { STAGE_LANES } from "../config/stage-lanes.ts";
import { textX } from "../lib/block-label.ts";
import { gatherMarks, placeLevels } from "../lib/block-marks.ts";
import type { BoardWindow } from "./board-window.ts";
import type { DayBoard } from "./day-board.ts";
import type { StageLane } from "./stage-lanes.ts";

type MadeKey = DayAction["made"][number];

const MADE_WORDS: Record<MadeKey, string> = {
  commit: "커밋",
  pr: "PR 만듦",
  merge: "머지",
};

/** 마름모와 그 둘레에 비우는 띠의 폭이다. */
const SIGN_X = 14;
const SIGN_LEVEL_Y = 14;
/** 단계 칸의 아래 선에서 마름모의 가운데까지다. 둘 사이가 3px 뜬다. */
const SIGN_ABOVE_Y = 8;
const NAME_GAP_X = 4;

export type BoardMade = {
  id: string;
  /** 묶음의 마지막 행동이다. */
  call: string;
  words: string;
  /** 커밋이거나 옆의 표시와 겹치면 `null`이다. */
  name: string | null;
  count: number;
  isCommit: boolean;
  isSelected: boolean;
  /** 마름모의 가운데다. */
  x: number;
  y: number;
};

type MadeSign = { kind: MadeKey; call: string; endMs: number; x: number };
type LevelSign = { x: number; level: number; count: number };

const listMade = (
  { actions }: DayBoard,
  lane: StageLane,
  { toX, workKey }: BoardWindow,
): MadeSign[] =>
  actions
    .filter((item) => item.lane === lane && item.action.work === workKey)
    .flatMap(({ action: { call, made, endedAt } }) => {
      if (endedAt === null) return [];

      const endMs = Date.parse(endedAt);

      return made.map((kind) => ({ kind, call, endMs, x: toX(endMs) }));
    })
    .toSorted((one, other) => one.endMs - other.endMs);

const hasNameRoom = (name: string, sign: LevelSign, signs: LevelSign[]) => {
  const endX = sign.x - SIGN_X / 2;
  const startX = endX - NAME_GAP_X - textX(name);

  return signs.every(
    (other) =>
      other === sign ||
      other.level !== sign.level ||
      other.x - SIGN_X / 2 >= endX ||
      other.x + SIGN_X / 2 + (other.count > 1 ? MARK_COUNT_X : 0) <= startX,
  );
};

/** 고른 작업이 만든 커밋 · PR · 머지다. 「모든 작업」이면 두지 않는다. */
export const placeMade = (
  board: DayBoard,
  window: BoardWindow,
  selectedCall: string | undefined,
): BoardMade[] =>
  STAGE_LANES.flatMap((lane, index) => {
    const place = board.stack.lanes[index];
    if (!place) return [];

    const groups = gatherMarks(listMade(board, lane, window), SIGN_X);
    const levels = placeLevels(groups.map(({ x }) => ({ x, widthX: SIGN_X })));
    const signs = groups.map(({ x, marks }, order) => ({
      x,
      marks,
      count: marks.length,
      level: levels[order] ?? 0,
    }));

    return signs.flatMap((sign): BoardMade[] => {
      const { x, marks, count, level } = sign;
      const last = marks.at(-1);
      if (!last || !window.isNear(x - SIGN_X / 2, SIGN_X)) return [];

      const word = MADE_WORDS[last.kind];
      const isCommit = last.kind === "commit";

      return [
        {
          id: `${marks[0]?.call} ${last.kind}`,
          call: last.call,
          words: [
            count > 1 ? `${word} ${count}개` : word,
            formatClock(last.endMs),
            "추정",
          ].join(" · "),
          name: !isCommit && hasNameRoom(word, sign, signs) ? word : null,
          count,
          isCommit,
          isSelected: marks.some(({ call }) => call === selectedCall),
          x,
          y: place.topY + place.heightY - SIGN_ABOVE_Y - level * SIGN_LEVEL_Y,
        },
      ];
    });
  });
