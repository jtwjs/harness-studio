import { dayAt } from "@/entities/day";
import type { Count, RulesResponse } from "@/shared/api";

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
