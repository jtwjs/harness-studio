import type {
  PeriodDays,
  PeriodResponse,
  PeriodViolation,
  PeriodWork,
} from "../contract.ts";
import { runBlocks } from "./block-runs.ts";
import { dayKey } from "./hook-rows.ts";
import {
  periodRangeOf,
  type RangeRecords,
  readRange,
} from "./range-records.ts";
import { firstMsOf } from "./rows.ts";
import { trackOf } from "./works.ts";

type RangeRead = ReturnType<typeof readRange>;
type PeriodRead = RangeRead & { runs: ReturnType<typeof runBlocks> };

const isoOf = (ms: number | null) =>
  ms === null ? null : new Date(ms).toISOString();

const withoutWork = ({
  stage,
  at,
  rule,
}: RangeRead["violations"][number]): PeriodViolation => ({ stage, at, rule });

const recordsOf = (
  { actions, runs, violations }: PeriodRead,
  keys: Set<string>,
) => ({
  actions: actions.filter(({ work }) => keys.has(work)),
  runs: runs
    .filter(({ work }) => keys.has(work))
    .map(({ hook, tool, blocks, end }) => ({ hook, tool, blocks, end })),
  violations: violations
    .filter(({ work }) => work !== null && keys.has(work))
    .map(withoutWork),
});

/** 가장 늦게 끝난 행동의 때다. 결과가 없는 행동은 부른 때로 본다. */
const lastEndOf = (actions: RangeRead["actions"]) =>
  actions
    .map(({ startedAt, endedAt }) => endedAt ?? startedAt)
    .toSorted()
    .at(-1);

const calledDaysOf = (actions: RangeRead["actions"]) => [
  ...new Set(actions.map(({ startedAt }) => dayKey(new Date(startedAt)))),
];

const stateOf = (
  { mergedKeys, runningKeys }: RangeRead,
  key: string,
): PeriodWork["state"] => {
  if (mergedKeys.has(key)) return "merged";

  return runningKeys.has(key) ? "running" : "ended";
};

const buildWork = (
  read: PeriodRead,
  {
    key,
    name,
    nameFrom,
    continuesBefore,
    continuesAfter,
  }: RangeRead["works"][number],
): PeriodWork[] => {
  const { actions, runs, violations } = recordsOf(read, new Set([key]));
  const first = actions.at(0);
  const endedAt = lastEndOf(actions);
  if (first === undefined || endedAt === undefined) return [];

  return [
    {
      key,
      name,
      nameFrom,
      track: trackOf({ key, nameFrom }),
      continuesBefore,
      continuesAfter,
      drifted: read.driftedKeys.has(key),
      unreadAgentFiles: read.unread.filter((work) => work === key).length,
      state: stateOf(read, key),
      startedAt: first.startedAt,
      endedAt,
      calledDays: calledDaysOf(actions),
      actions: actions.length,
      instructions: read.instructions.filter(({ work }) => work === key).length,
      commits: actions.filter(({ made }) => made.includes("commit")).length,
      runs,
      violations,
    },
  ];
};

const buildBase = (read: PeriodRead): PeriodResponse["base"] => {
  const keys = new Set(
    read.works.filter(({ kind }) => kind === "session").map(({ key }) => key),
  );
  const { actions, runs, violations } = recordsOf(read, keys);

  return { sessions: keys.size, actions: actions.length, runs, violations };
};

export const buildPeriod = ({
  project,
  days,
  lastDay,
  firstBlockMs,
  ...records
}: Omit<RangeRecords, "range"> & {
  project: string;
  days: PeriodDays;
  /** `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다. 이 날도 든다. */
  lastDay: string;
  /** 모든 프로젝트의 막음 기록의 시작이다. 한 줄도 없으면 `null`이다. */
  firstBlockMs: number | null;
}): Omit<PeriodResponse, "measured"> => {
  const range = readRange({ ...records, range: periodRangeOf(lastDay, days) });
  const read = { ...range, runs: runBlocks(range) };

  return {
    project,
    days,
    lastDay,
    recordedFrom: {
      blocks: isoOf(firstBlockMs),
      violations: isoOf(firstMsOf(records.judgments)),
    },
    works: read.works
      .filter(({ kind }) => kind === "work")
      .flatMap((work) => buildWork(read, work)),
    base: buildBase(read),
    unknownViolations: read.violations
      .filter(({ work }) => work === null)
      .map(withoutWork),
  };
};
