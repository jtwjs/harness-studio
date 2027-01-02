import type { ActivityResponse, Count } from "../contract.ts";
import type { HookLine } from "../sources/hook-log.ts";
import type { Deny } from "../sources/rule-log.ts";
import { dayKey, daysUntil } from "./hook-rows.ts";
import { createBlockersOf, dayRangeOf } from "./range-records.ts";
import { firstMsOf, NO_RECORD } from "./rows.ts";

type CallTime = { call: string; atMs: number };

const COUNTING: Count = { none: "counting" };

const dayOfMs = (ms: number | null) =>
  ms === null ? null : dayKey(new Date(ms));

export const buildActivity = ({
  project,
  lastDay,
  calls,
  firstCallMs,
  firstBlockMs,
  denies,
  hookLines,
  isCounting,
}: {
  project: string;
  /** `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다. */
  lastDay: string;
  /** 이 프로젝트의 것이고 부른 번호가 겹치지 않는다. */
  calls: CallTime[];
  /** 추가한 모든 프로젝트의 가장 이른 행동의 때다. */
  firstCallMs: number | null;
  /** 모든 프로젝트의 막음 기록의 시작이다. 한 줄도 없으면 `null`이다. */
  firstBlockMs: number | null;
  denies: Deny[];
  hookLines: HookLine[];
  /** 전체 색인이 끝나지 않았다. */
  isCounting: boolean;
}): Omit<ActivityResponse, "measured"> => {
  const days = daysUntil(new Date(dayRangeOf(lastDay).fromMs));
  if (isCounting) {
    return {
      project,
      firstDay: null,
      days: days.map((day) => ({ day, actions: COUNTING, blocks: COUNTING })),
    };
  }

  const blockersOf = createBlockersOf({ denies, hookLines, results: [] });
  const callsByDay = Map.groupBy(calls, ({ atMs }) => dayKey(new Date(atMs)));
  const firstRecorded = dayOfMs(firstCallMs);
  const firstBlocked = dayOfMs(firstBlockMs);
  const countOf = (day: string, first: string | null, value: number): Count =>
    first === null || day < first ? NO_RECORD : { value };

  return {
    project,
    firstDay: dayOfMs(firstMsOf(calls)),
    days: days.map((day) => {
      const own = callsByDay.get(day) ?? [];
      const blocks = own.flatMap(({ call }) => blockersOf(call));

      return {
        day,
        actions: countOf(day, firstRecorded, own.length),
        blocks: countOf(day, firstBlocked, blocks.length),
      };
    }),
  };
};
