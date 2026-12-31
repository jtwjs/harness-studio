import type { DayResponse } from "@/shared/api";

import { ALL_WORKS } from "../config/timeline.ts";
import type { TimelineSearch } from "./timeline-search";

/** 주소에 있었지만 기록에 없는 값이다. */
export type MissingValue = "project" | "work" | "action";

export const missingValues = (
  { works, actions }: DayResponse,
  { work, action }: TimelineSearch,
): MissingValue[] => {
  const hasWork =
    work === undefined ||
    work === ALL_WORKS ||
    works.some(({ key }) => key === work);
  const hasAction =
    action === undefined || actions.some(({ call }) => call === action);

  return [
    ...(hasWork ? [] : ["work" as const]),
    ...(hasAction ? [] : ["action" as const]),
  ];
};
