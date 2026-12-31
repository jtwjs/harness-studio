import type { PeriodResponse, PeriodWork } from "@/shared/api";

import type { WorkGroupKey } from "../config/work-groups.ts";
import { workCounts } from "./period-bars.ts";

export interface WorkGroup {
  key: WorkGroupKey;
  works: PeriodWork[];
  /** 막힘 수의 합이다. */
  blocks: number;
}

const GROUP_KEYS: WorkGroupKey[] = ["drifted", "blocked", "calm"];

const countBlocks = ({ runs }: PeriodWork): number =>
  runs.reduce((total, { blocks }) => total + blocks.length, 0);

const groupKeyOf = (work: PeriodWork): WorkGroupKey => {
  if (work.drifted) return "drifted";

  return countBlocks(work) > 0 ? "blocked" : "calm";
};

/** 묶음 셋을 늘 같은 차례로 준다. */
export const groupWorks = (works: PeriodWork[]): WorkGroup[] =>
  GROUP_KEYS.map((key) => {
    const grouped = works.filter((work) => groupKeyOf(work) === key);

    return {
      key,
      works: grouped,
      blocks: grouped.reduce((total, work) => total + countBlocks(work), 0),
    };
  });

/** 「막힘 없음」에 든 것 가운데 막음 기록이 없어 막혔는지 모르는 작업의 수다. */
export const countUnrecorded = (
  { key, works }: WorkGroup,
  recordedFrom: PeriodResponse["recordedFrom"],
): number =>
  key === "calm"
    ? works.filter((work) => workCounts(work, recordedFrom).hook === null)
        .length
    : 0;
