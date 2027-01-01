import { dayAt } from "@/entities/day";
import type { Count, RulesResponse } from "@/shared/api";

/** 모든 글 규칙 줄의 위반을 더한다. `lastDay`는 기간의 마지막 날이다. */
export const ruleViolations = (
  { rows, recordedFrom }: Pick<RulesResponse, "rows" | "recordedFrom">,
  lastDay: string,
): Count => {
  const violated = rows.reduce(
    (sum, { judgments }) =>
      judgments && "violated" in judgments ? sum + judgments.violated : sum,
    0,
  );
  const isRecorded =
    recordedFrom.violations !== null &&
    dayAt(Date.parse(recordedFrom.violations)) <= lastDay;

  return violated > 0 || isRecorded
    ? { value: violated }
    : { none: "no-record" };
};
