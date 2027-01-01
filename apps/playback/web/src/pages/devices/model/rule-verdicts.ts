import type { RuleDetailResponse } from "@/shared/api";

export type RuleVerdict = NonNullable<RuleDetailResponse["verdicts"]>[number];

/** 묶음마다 처음 보이는 줄의 수다. */
export const VERDICTS_PER_GROUP = 10;
/** 판정마다 처음 보이는 자리의 수다. */
export const PLACES_PER_VERDICT = 3;

/** 이으면 받은 글 그대로다. */
export const splitAfterSlashes = (place: string): string[] =>
  place.split(/(?<=\/)/);

const GROUP_TITLES: { result: RuleVerdict["result"]; title: string }[] = [
  { result: "violated", title: "위반한 때" },
  { result: "kept", title: "지킨 때" },
  { result: "notApplicable", title: "해당 없음" },
  { result: "unknown", title: "모름" },
];

/** 묶음 안의 차례는 받은 차례 그대로다. 판정이 없는 묶음은 뺀다. */
export const verdictGroups = (verdicts: RuleVerdict[]) =>
  GROUP_TITLES.map(({ result, title }) => ({
    result,
    title,
    verdicts: verdicts.filter((verdict) => verdict.result === result),
  })).filter((group) => group.verdicts.length > 0);
