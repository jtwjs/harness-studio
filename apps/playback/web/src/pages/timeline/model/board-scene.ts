import { formatLength } from "@/entities/day";
import type { DayResponse } from "@/shared/api";

import { DRAWN_SIDE_VIEWS, RUNNING_TEXT_X } from "../config/timeline.ts";
import { FOLD_LABEL_X, placeTicks, type TimeTick } from "../lib/time-ticks.ts";
import {
  type BlockChoice,
  type BoardBlock,
  type BoardLink,
  placeBlocks,
  placeInstructionLinks,
  placeLinks,
} from "./board-blocks";
import { type BoardCheck, placeBoardChecks } from "./board-checks.ts";
import { type BoardMade, placeMade } from "./board-made.ts";
import {
  type BoardMark,
  type BoardMarkLink,
  placeBoardMarks,
} from "./board-marks";
import { type BoardSeam, placeSeams } from "./board-seams.ts";
import { openWindow } from "./board-window.ts";
import { type BoardFrame, visibleInDay } from "./board-frame.ts";
import type { DayBoard } from "./day-board.ts";
import { listWorks } from "./day-works.ts";
import { fitSideTexts } from "./side-texts.ts";
import type { NextDay } from "./work-days.ts";

const FLAG_TEXT_X = 48;
/** 눈금의 때 글자가 가운데에서 한쪽으로 차지하는 폭이다. */
const TICK_HALF_X = 32;

export type BoardFold = {
  startMs: number;
  length: string;
  x: number;
  widthX: number;
  /** 앞에서 글을 보인 틈과 가까우면 글을 뺀다. */
  hasText: boolean;
};
export type BoardFlag = {
  id: string;
  work: string;
  x: number;
  isDim: boolean;
  /** 다음 깃발과 가까우면 글을 뺀다. */
  hasText: boolean;
};
/** 도는 작업의 마지막 네모 끝이다. */
export type RunningEnd = {
  workKey: string;
  x: number;
  /** 다음 것과 가까우면 글을 뺀다. */
  hasText: boolean;
};

export type BoardScene = {
  /** 보이는 처음과 끝이고 하루를 벗어나지 않는다. */
  startMs: number;
  endMs: number;
  /** 보이는 때에 접은 틈이 걸친다. */
  hasFoldInView: boolean;
  ticks: TimeTick[];
  folds: BoardFold[];
  flags: BoardFlag[];
  blocks: BoardBlock[];
  links: BoardLink[];
  marks: BoardMark[];
  markLinks: BoardMarkLink[];
  checks: BoardCheck[];
  made: BoardMade[];
  runningEnds: RunningEnd[];
  seams: BoardSeam[];
};

interface SceneOptions {
  day: DayResponse;
  board: DayBoard;
  frame: BoardFrame;
  workKey: string | null;
  choice: BlockChoice;
  nextDays: NextDay[];
}

const markFoldTexts = (folds: Omit<BoardFold, "hasText">[]): BoardFold[] => {
  let lastTextX = -Infinity;

  return folds.map((fold) => {
    const centerX = fold.x + fold.widthX / 2;
    const hasText = centerX - lastTextX >= FOLD_LABEL_X;
    if (hasText) lastTextX = centerX;

    return { ...fold, hasText };
  });
};

export const placeScene = ({
  day,
  board,
  frame,
  workKey,
  choice,
  nextDays,
}: SceneOptions): BoardScene => {
  const { viewport, view, viewX } = frame;
  const scale = viewport.scaleOf(view);
  const sideX = DRAWN_SIDE_VIEWS * viewX;
  const window = openWindow({
    scale,
    centerMs: view.centerMs,
    viewX,
    workKey,
  });
  const { marks, links: markLinks } = placeBoardMarks(
    board.actions,
    window,
    choice.selectedCall,
  );
  const blocks = placeBlocks(board.actions, day.works, window, choice);
  const made = placeMade(board, window, choice.selectedCall);
  const checks = placeBoardChecks(day.checks, board, window, {
    marks,
    made,
    selectedCall: choice.selectedCall,
  });
  const flags = day.instructions
    .map(({ work, at }, index) => ({
      id: `${work} ${at} ${index}`,
      work,
      x: window.toX(Date.parse(at)),
      isDim: workKey !== null && work !== workKey,
    }))
    .toSorted((one, other) => one.x - other.x);

  const works = listWorks(day.works, board.actions);
  const pickedSpan = works.find(({ key }) => key === workKey)?.span;
  const runningEnds = works
    .flatMap(({ key, span, isRunning }) =>
      isRunning && span && (workKey === null || key === workKey)
        ? [{ workKey: key, x: window.toX(span.endMs) }]
        : [],
    )
    .toSorted((one, other) => one.x - other.x);

  const folds = markFoldTexts(
    scale.folds.map(({ startMs, endMs }) => {
      const x = window.toX(startMs);

      return {
        startMs,
        length: formatLength(endMs - startMs),
        x,
        widthX: window.toX(endMs) - x,
      };
    }),
  );
  const seams = pickedSpan ? placeSeams(nextDays, pickedSpan, window) : [];

  return {
    ...visibleInDay(frame),
    hasFoldInView: folds.some(({ x, widthX }) => window.isVisible(x, widthX)),
    ticks: placeTicks({
      scale,
      minuteX: view.minuteX,
      fromX: window.leftX - sideX,
      toX: window.leftX + viewX + sideX,
    })
      .map((tick) => ({ ...tick, x: tick.x - window.leftX }))
      .filter(
        (tick) =>
          !seams.some(
            ({ x, widthX }) =>
              tick.x > x - TICK_HALF_X && tick.x < x + widthX + TICK_HALF_X,
          ),
      ),
    folds: folds.filter(({ x, widthX }) => window.isNear(x, widthX)),
    flags: flags
      .map((flag, index) => ({
        ...flag,
        hasText: (flags[index + 1]?.x ?? Infinity) - flag.x >= FLAG_TEXT_X,
      }))
      .filter(({ x }) => window.isNear(x, FLAG_TEXT_X)),
    blocks,
    links: [
      ...placeInstructionLinks(board.actions, day.instructions, window),
      ...placeLinks(board.actions, day.instructions, window),
    ],
    ...fitSideTexts({ marks, checks, blocks, made }),
    markLinks,
    made,
    runningEnds: runningEnds
      .map((end, index) => ({
        ...end,
        hasText:
          (runningEnds[index + 1]?.x ?? Infinity) - end.x >= RUNNING_TEXT_X,
      }))
      .filter(({ x }) => window.isNear(x, RUNNING_TEXT_X)),
    seams,
  };
};
