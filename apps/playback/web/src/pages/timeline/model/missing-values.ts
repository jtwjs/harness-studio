import type { DayResponse } from "@/shared/api";
import type { MissingValue } from "@/shared/model/missing-values";

import { ALL_WORKS } from "../config/timeline.ts";
import type { TimelineSearch } from "./timeline-search";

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
