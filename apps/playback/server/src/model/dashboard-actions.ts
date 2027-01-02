import type {
  DashboardProject,
  DashboardResponse,
  DashboardWork,
  NoActionKey,
  PeriodDays,
} from "../contract.ts";
import type { CallCount } from "../sources/session-index-store.ts";
import { dayKey } from "./hook-rows.ts";
import { createCountedBranchOf } from "./works.ts";

type SessionCount = CallCount & { session: string };
export type ProjectCalls = {
  key: string;
  /** 고른 기간의 것만 있다. */
  counts: SessionCount[];
  /** 그 프로젝트의 모든 브랜치다. 고른 기간 밖의 것도 든다. 갈래 브랜치의 앞 이름이 있는지 여기서 본다. */
  branches: string[];
  baseBranches: string[];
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

/** 기준 브랜치와 브랜치가 없는 것은 세션마다 작업 하나다. */
const createWorkOf = ({
  branches,
  baseBranches,
}: Pick<ProjectCalls, "branches" | "baseBranches">) => {
  const countedBranchOf = createCountedBranchOf({
    known: new Set(branches),
    baseBranches,
  });

  return (count: SessionCount): { id: string; work: DashboardWork } => {
    const counted = countedBranchOf(count);
    if (counted === null || counted.isBase) {
      return {
        id: JSON.stringify(["session", count.session]),
        work: { kind: counted === null ? "no-branch" : "base" },
      };
    }

    return {
      id: JSON.stringify(["branch", counted.name]),
      work: { kind: "branch", name: counted.name },
    };
  };
};

const countActions = (calls: ProjectCalls, period: Period): Actions => {
  const { counts } = calls;
  const [first, ...rest] = counts;
  if (first === undefined) return { none: "no-record" };

  const latest = rest.reduce(
    (found, count) => (count.lastMs > found.lastMs ? count : found),
    first,
  );
  const workOf = createWorkOf(calls);

  return {
    slots: countSlots(counts, period),
    activeDays: new Set(counts.map(({ atMs }) => dayKey(new Date(atMs)))).size,
    works: new Set(counts.map((count) => workOf(count).id)).size,
    lastWork: workOf(latest).work,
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
