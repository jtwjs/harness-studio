import type {
  DashboardProject,
  DashboardResponse,
  NoActionKey,
  PeriodDays,
} from "../contract.ts";
import type { CallCount } from "../sources/session-index-store.ts";
import { dayKey } from "./hook-rows.ts";
import { isIn, type Range } from "./range.ts";
import {
  branchOf,
  createRootOf,
  groupWorks,
  type WorkRecords,
} from "./works.ts";

type SessionCount = CallCount & { session: string };
export type ProjectCalls = {
  key: string;
  /** 고른 기간의 것만 있다. */
  counts: SessionCount[];
  /** 고른 기간에 행동이 없거나 세지 못했으면 `null`이다. */
  works: Pick<CountedActions, "works" | "sessions" | "lastWork"> | null;
  lastMs: number | null;
  /** 세션 기록을 세지 못한 까닭이다. 셌으면 `null`이다. `files`는 못 읽은 세션 기록의 수다. */
  missing: { none: "counting" } | { none: "unreadable"; files: number } | null;
};
type Actions = DashboardProject["actions"];
type CountedActions = Extract<Actions, { slots: number[] }>;
type Period = { days: PeriodDays; lastDay: string };

const SLOTS_PER_DAY: Record<PeriodDays, number> = { 1: 24, 7: 24, 30: 1 };

const sum = (numbers: number[]) =>
  numbers.reduce((total, number) => total + number, 0);

/** 이 컴퓨터의 시간대다. 서머타임이 바뀌는 날에도 칸의 수는 같다. */
export const slotStartsOf = (lastDay: string, days: PeriodDays): number[] =>
  Array.from({ length: days }, (_, index) => index + 1 - days).flatMap(
    (shift) => {
      const day = new Date(`${lastDay}T00:00:00`);
      day.setDate(day.getDate() + shift);

      return Array.from({ length: SLOTS_PER_DAY[days] }, (_, hour) =>
        new Date(day).setHours(hour),
      );
    },
  );

const countSlots = (
  counts: SessionCount[],
  { days, lastDay }: Period,
): number[] => {
  const starts = slotStartsOf(lastDay, days);
  const bySlot = Map.groupBy(counts, ({ atMs }) =>
    starts.findLastIndex((startMs) => startMs <= atMs),
  );

  return starts.map((_, slot) =>
    sum((bySlot.get(slot) ?? []).map(({ calls }) => calls)),
  );
};

/** `calls`에는 기간 밖의 행동도 넣는다. 작업의 이름과 갈래가 그것으로 정해진다. */
export const countWorks = (
  records: WorkRecords,
  range: Range,
): ProjectCalls["works"] => {
  const { calls } = records;
  const last = calls.findLast((call) => isIn(range, call));
  if (last === undefined) return null;

  const { works, workOf } = groupWorks({ ...records, day: range });
  const named = works.filter(({ kind }) => kind === "work");
  const lastNamed = named.find(({ key }) => key === workOf.get(last.call));

  return {
    works: named.length,
    sessions: works.length - named.length,
    lastWork:
      lastNamed === undefined
        ? {
            kind:
              branchOf(createRootOf(calls)(last)) === null
                ? "no-branch"
                : "base",
          }
        : { kind: "work", name: lastNamed.name },
  };
};

const countActions = (calls: ProjectCalls, period: Period): Actions => {
  const { counts, works } = calls;
  const [first, ...rest] = counts;
  if (first === undefined || works === null) return { none: "no-record" };

  const latest = rest.reduce(
    (found, count) => (count.lastMs > found.lastMs ? count : found),
    first,
  );

  return {
    slots: countSlots(counts, period),
    activeDays: new Set(counts.map(({ atMs }) => dayKey(new Date(atMs)))).size,
    ...works,
    lastDay: dayKey(new Date(latest.lastMs)),
  };
};

export const buildProjectActions = (
  calls: ProjectCalls,
  period: Period,
): Pick<DashboardProject, "lastActionAt" | "actions"> => {
  const { lastMs, missing } = calls;
  if (missing !== null) {
    return { lastActionAt: { none: missing.none }, actions: missing };
  }

  return {
    lastActionAt:
      lastMs === null
        ? { none: "no-record" }
        : { value: new Date(lastMs).toISOString() },
    actions: countActions(calls, period),
  };
};

const sumBars = (counted: CountedActions[], slotsPerBar: number): number[] => {
  const slotCount = counted[0]?.slots.length ?? 0;

  return Array.from({ length: slotCount / slotsPerBar }, (_, bar) =>
    sum(
      counted.flatMap(({ slots }) =>
        slots.slice(bar * slotsPerBar, (bar + 1) * slotsPerBar),
      ),
    ),
  );
};

/** 기간에 행동이 있는 프로젝트가 하나도 없으면 `bars`가 비어 있다. */
export const sumActions = (
  projects: Pick<DashboardProject, "actions">[],
  slotsPerBar: 1 | 24,
): Pick<DashboardResponse["totals"], "worked" | "bars"> => {
  const all = projects.map(({ actions }) => actions);
  const countOf = (reason: NoActionKey) =>
    all.filter((actions) => "none" in actions && actions.none === reason)
      .length;
  if (countOf("counting") > 0) {
    return { worked: { none: "counting" }, bars: { none: "counting" } };
  }

  const counted = all.filter((actions) => "slots" in actions);

  return {
    worked: {
      value: counted.length,
      added: projects.length,
      unread: countOf("unreadable"),
    },
    bars: sumBars(counted, slotsPerBar),
  };
};
