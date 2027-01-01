import type { DayAction, DayResponse, DayWork } from "../contract.ts";
import type { GateLine } from "../sources/hook-log.ts";
import { stageActions } from "./action-stages.ts";
import { linkChecks } from "./checks.ts";
import { dayRangeOf, type RangeRecords, readRange } from "./range-records.ts";

export const buildDay = ({
  project,
  day,
  gateLines,
  ...records
}: Omit<RangeRecords, "range"> & {
  project: string;
  /** `YYYY-MM-DD`이고 서버가 도는 컴퓨터의 시간대다. */
  day: string;
  /** 다른 프로젝트의 것이 섞여 있다. */
  gateLines: GateLine[];
}): Omit<DayResponse, "measured"> => {
  const range = dayRangeOf(day);
  const read = readRange({ ...records, range });
  const stages = stageActions({ calls: read.calls, hookLines: read.ownLines });
  const actions = read.actions.flatMap((action): DayAction[] => {
    const staged = stages.get(action.call);

    return staged === undefined ? [] : [{ ...action, ...staged }];
  });
  const dayCalls = new Set(actions.map(({ call }) => call));

  return {
    project,
    day,
    hasStageRecord: read.ownLines.some(
      ({ call, stage }) =>
        call !== null && stage !== null && dayCalls.has(call),
    ),
    works: read.works.map((work): DayWork => ({
      ...work,
      drifted: read.driftedKeys.has(work.key),
      unreadAgentFiles: read.unread.filter((key) => key === work.key).length,
      running: read.runningKeys.has(work.key),
    })),
    actions,
    instructions: read.instructions,
    unreadAgentFiles: read.unread.length,
    violations: read.violations,
    checks: linkChecks({ gateLines, files: records.files, range, actions }),
  };
};
