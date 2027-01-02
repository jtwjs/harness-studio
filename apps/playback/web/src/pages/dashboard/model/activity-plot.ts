import { countStartedSlots, type PeriodSlot, shiftDay } from "@/entities/day";
import type { DashboardResponse, PeriodDays } from "@/shared/api";

import { actionCount } from "./project-card";

const TICK_STEPS = 4;
/** 가장 높은 막대의 위에 수를 쓸 자리를 남긴다. */
const MOST_SHARE = 0.9;
const ROUND_STEPS = [1, 2, 2.5, 5, 7.5, 10];

const TOP_Y = 4;
const LEAST_BAR_Y = 2;
const WEEK_GAP_X = 6;
const GAP_X = 3;
const SPAN_END_X = 2;

export const PLOT_Y = { height: 136, floor: 134 };

export type SlotTimes = Pick<
  DashboardResponse,
  "lastDay" | "slotStarts" | "slotsPerBar" | "firstActionAt" | "measured"
>;

/** `no-record`는 첫 기록보다 앞서 끝난 칸이고, `to-come`은 아직 시작하지 않은 칸이다. */
type BarState = "counted" | "no-record" | "to-come";

export type ActivityBar = PeriodSlot & {
  state: BarState;
  /** 이 칸의 행동을 더한 수다. */
  total: number;
};

export type ActivityLine = {
  key: string;
  name: string;
  /** 회색이면 `null`이다. */
  colorIndex: number | null;
  /** 막대와 차례와 수가 같다. */
  counts: number[];
  total: number;
};

const sum = (counts: number[]): number =>
  counts.reduce((total, count) => total + count, 0);

/** 0부터 고르게 놓은 눈금 다섯이다. */
export const countTicks = (most: number): number[] => {
  const least = Math.max(1, most / MOST_SHARE / TICK_STEPS);
  const power = 10 ** Math.floor(Math.log10(least));
  const step =
    ROUND_STEPS.map((round) => round * power).find(
      (each) => Number.isInteger(each) && each >= least,
    ) ?? power * 10;

  return Array.from({ length: TICK_STEPS + 1 }, (_, index) => index * step);
};

const barSlots = ({
  lastDay,
  slotStarts,
  slotsPerBar,
}: SlotTimes): PeriodSlot[] => {
  const starts = slotStarts
    .filter((_, index) => index % slotsPerBar === 0)
    .map((start) => Date.parse(start));
  const periodEndMs = Date.parse(`${shiftDay(lastDay, 1)}T00:00:00`);

  return starts.map((startMs, index) => ({
    startMs,
    endMs: starts[index + 1] ?? periodEndMs,
  }));
};

/** `totals`는 기간에 행동이 하나도 없으면 비어 있다. */
export const activityBars = (
  answer: SlotTimes,
  totals: number[],
): ActivityBar[] => {
  const { firstActionAt, measured } = answer;
  const slots = barSlots(answer);
  const startedCount = countStartedSlots(slots, measured.readAt);
  const firstMs = firstActionAt === null ? Infinity : Date.parse(firstActionAt);

  const stateOf = ({ endMs }: PeriodSlot, index: number): BarState => {
    if (index >= startedCount) return "to-come";

    return endMs <= firstMs ? "no-record" : "counted";
  };

  return slots.map((slot, index) => ({
    ...slot,
    state: stateOf(slot, index),
    total: totals[index] ?? 0,
  }));
};

const mergeGray = (lines: ActivityLine[]): ActivityLine[] => {
  const [first, ...others] = lines;
  if (!first) return [];

  return [
    {
      key: "gray",
      name: `그 밖 ${lines.length}`,
      colorIndex: null,
      counts: others.reduce(
        (merged, { counts }) =>
          merged.map((count, index) => count + (counts[index] ?? 0)),
        first.counts,
      ),
      total: sum(lines.map(({ total }) => total)),
    },
  ];
};

/** 기간에 행동이 있는 프로젝트만 준다. 회색은 모두 하나로 묶어 끝에 둔다. */
export const activityLines = ({
  projects,
  slotsPerBar,
}: Pick<DashboardResponse, "projects" | "slotsPerBar">): ActivityLine[] => {
  const lines = projects.flatMap(({ key, name, colorIndex, actions }) => {
    if ("none" in actions) return [];

    const { slots } = actions;
    const counts = Array.from(
      { length: slots.length / slotsPerBar },
      (_, index) =>
        sum(slots.slice(index * slotsPerBar, (index + 1) * slotsPerBar)),
    );

    return [{ key, name, colorIndex, counts, total: actionCount(actions) }];
  });

  return [
    ...lines.filter(({ colorIndex }) => colorIndex !== null),
    ...mergeGray(lines.filter(({ colorIndex }) => colorIndex === null)),
  ];
};

/** 기록이 없는 앞쪽과 이미 온 칸의 폭(px)이다. */
export const spansOf = (bars: ActivityBar[], width: number) => {
  const slotX = width / bars.length;
  const unrecorded = bars.filter(({ state }) => state === "no-record").length;
  const started = bars.filter(({ state }) => state !== "to-come").length;

  return {
    /** 기록이 없는 칸이 없으면 0이다. */
    unrecordedX: unrecorded === 0 ? 0 : unrecorded * slotX - SPAN_END_X,
    startedX: started * slotX,
  };
};

interface PlotOptions {
  /** 그림의 폭(px)이다. */
  width: number;
  days: PeriodDays;
  /** 좁은 창이다. 글을 덜 쓴다. */
  isNarrow: boolean;
}

/** 막대와 선과 눈금의 자리(px)다. */
export const activityPlot = (
  bars: ActivityBar[],
  { width, days, isNarrow }: PlotOptions,
) => {
  const totals = bars.map(({ total }) => total);
  const most = Math.max(0, ...totals);
  const ticks = countTicks(most);
  const top = ticks.at(-1) ?? 1;
  const slotX = width / bars.length;
  const gapX = days === 7 ? WEEK_GAP_X : GAP_X;
  const yOf = (count: number) =>
    PLOT_Y.floor - (count / top) * (PLOT_Y.floor - TOP_Y);
  const centerOf = (index: number) => (index + 0.5) * slotX;
  const isMostOnly = days === 30 || (days === 1 && isNarrow);
  const mostIndex = totals.indexOf(most);

  return {
    ticks: ticks.map((count) => ({ count, y: yOf(count) })),
    bars: bars.flatMap(({ total }, index) => {
      if (total === 0) return [];

      const height = Math.max(
        LEAST_BAR_Y,
        Math.round(PLOT_Y.floor - yOf(total)),
      );

      return [
        {
          index,
          total,
          x: Math.round(index * slotX + gapX),
          y: PLOT_Y.floor - height,
          width: Math.max(1, Math.round(slotX - 2 * gapX)),
          height,
          centerX: centerOf(index),
          isCounted: !isMostOnly || index === mostIndex,
        },
      ];
    }),
    pointsOf: ({ counts }: ActivityLine) =>
      counts.flatMap((count, index) =>
        bars[index]?.state === "counted"
          ? [{ index, x: centerOf(index), y: yOf(count) }]
          : [],
      ),
    ...spansOf(bars, width),
  };
};
