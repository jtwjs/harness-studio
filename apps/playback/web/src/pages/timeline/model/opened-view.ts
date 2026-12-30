import type { DayResponse } from "@/shared/api";

import { FIRST_LENGTH_MS } from "../config/timeline.ts";
import { firstView } from "./first-view.ts";
import { ALL_WORKS, type TimelineSearch } from "./timeline-search.ts";

export type OpenedView = {
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
  centerMs: number;
  lengthMs: number;
};

/** 주소에 없는 값은 하루의 기록에서 고른다. */
export const openedView = (
  { works, actions }: Pick<DayResponse, "works" | "actions">,
  { work, action, at, span }: TimelineSearch,
): OpenedView => {
  const first = firstView({ works, actions });
  const workKey = work === ALL_WORKS ? null : (work ?? first?.work ?? null);
  const firstInWork =
    workKey === null
      ? first
      : firstView({
          works,
          actions: actions.filter((own) => own.work === workKey),
        });
  const selected = actions.find(({ call }) => call === action);

  return {
    workKey,
    centerMs:
      at ??
      (selected && Date.parse(selected.startedAt)) ??
      firstInWork?.centerMs ??
      first?.centerMs ??
      0,
    lengthMs: span ?? FIRST_LENGTH_MS,
  };
};
