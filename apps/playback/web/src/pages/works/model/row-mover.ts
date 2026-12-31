import type { PeriodWork } from "@/shared/api";

import { workRowId } from "./work-row-id";

export type RowStep = -1 | 1;

const ROW_KEYS: Record<string, RowStep | undefined> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

/** 줄을 옮기는 키가 아니면 `undefined`다. */
export const rowStepOf = (key: string): RowStep | undefined => ROW_KEYS[key];

interface RowMoverOptions {
  /** 지금 보이는 줄이고 화면의 차례다. */
  works: PeriodWork[];
  selectedWork: string | undefined;
  onWorkPick: (work: string) => void;
}

/** 이웃한 줄로 초점을 옮긴다. 고른 작업이 있으면 고른 것도 그 줄로 바뀐다. */
export const rowMover =
  ({ works, selectedWork, onWorkPick }: RowMoverOptions) =>
  (from: string, step: RowStep) => {
    const next = works[works.findIndex(({ key }) => key === from) + step];
    if (!next) return;

    document.getElementById(workRowId(next.key))?.focus();
    if (selectedWork !== undefined) onWorkPick(next.key);
  };
