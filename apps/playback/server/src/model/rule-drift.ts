import type { Judgments, RuleGroup } from "../contract.ts";
import type { readRange } from "./range-records.ts";

type RangeRead = Pick<ReturnType<typeof readRange>, "judged" | "works">;

/** 작업의 열쇠는 한 프로젝트 안에서만 겹치지 않는다. */
export type RuleDrift = {
  rule: string;
  /** 그 규칙을 어긴 작업이다. */
  drifted: Set<string>;
  /** 그 규칙의 위반이나 지킴 판정이 있는 작업이다. */
  seen: Set<string>;
};
type Sighting = { rule: string; work: string; violated: boolean };

/** 기준 브랜치의 세션과 작업을 모르는 판정은 뺀다. */
const sightingsIn = ({ judged, works }: RangeRead): Sighting[] => {
  const workKeys = new Set(
    works.filter(({ kind }) => kind === "work").map(({ key }) => key),
  );

  return judged.flatMap(({ judgment: { rule, result }, work }) =>
    work !== null &&
    workKeys.has(work) &&
    (result === "어김" || result === "지킴")
      ? [{ rule, work, violated: result === "어김" }]
      : [],
  );
};

export const gatherRuleDrift = (read: RangeRead): RuleDrift[] =>
  [...Map.groupBy(sightingsIn(read), ({ rule }) => rule)].map(
    ([rule, sightings]) => ({
      rule,
      drifted: new Set(
        sightings.filter(({ violated }) => violated).map(({ work }) => work),
      ),
      seen: new Set(sightings.map(({ work }) => work)),
    }),
  );

export const ruleGroupOf = (judgments: Judgments): RuleGroup => {
  if ("none" in judgments) return "not-judged";
  if (judgments.violated > 0) return "violated";

  return judgments.kept > 0 ? "kept" : "never-hit";
};
