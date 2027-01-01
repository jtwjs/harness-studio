import type { Judgments, RuleGroup } from "../contract.ts";
import type { readLinkedRange } from "./range-records.ts";

type RangeRead = Pick<ReturnType<typeof readLinkedRange>, "judged">;

/** 브랜치의 이름은 한 프로젝트 안에서만 겹치지 않는다. */
export type RuleDrift = {
  rule: string;
  /** 그 규칙을 어긴 브랜치다. */
  drifted: Set<string>;
  /** 그 규칙의 위반이나 지킴 판정이 있는 브랜치다. */
  seen: Set<string>;
  /** 브랜치를 모르거나 기준 브랜치에서 해 `seen`에 못 넣은 위반과 지킴의 수다. */
  leftOut: number;
};
type Sighting = { rule: string; branch: string; violated: boolean };

const isHit = ({ judgment: { result } }: RangeRead["judged"][number]) =>
  result === "어김" || result === "지킴";

const sightingsIn = (judged: RangeRead["judged"]): Sighting[] =>
  judged.flatMap(({ judgment: { rule, result }, branch }) =>
    branch === null || branch.isBase
      ? []
      : [{ rule, branch: branch.name, violated: result === "어김" }],
  );

export const gatherRuleDrift = ({ judged }: RangeRead): RuleDrift[] =>
  [...Map.groupBy(judged.filter(isHit), ({ judgment }) => judgment.rule)].map(
    ([rule, hits]) => {
      const sightings = sightingsIn(hits);

      return {
        rule,
        drifted: new Set(
          sightings
            .filter(({ violated }) => violated)
            .map(({ branch }) => branch),
        ),
        seen: new Set(sightings.map(({ branch }) => branch)),
        leftOut: hits.length - sightings.length,
      };
    },
  );

export const ruleGroupOf = (judgments: Judgments): RuleGroup => {
  if ("none" in judgments) return "not-judged";
  if (judgments.violated > 0) return "violated";

  return judgments.kept > 0 ? "kept" : "never-hit";
};
