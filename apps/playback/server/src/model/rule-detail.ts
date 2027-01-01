import type {
  RuleDetailResponse,
  RuleProject,
  RuleRow,
  RuleVerdict,
} from "../contract.ts";
import type { RepoRules } from "../sources/rule-files.ts";
import type { Judgment } from "../sources/rule-log.ts";
import { isIn, type Range } from "./range.ts";
import { NO_RECORD, sumDrifts } from "./rows.ts";
import type { RuleDrift } from "./rule-drift.ts";
import { countJudgments, findPlacedVerdicts } from "./rule-rows.ts";

type JudgedPlace = Pick<RuleVerdict, "project" | "work" | "branch">;

const RESULT_KEYS = {
  어김: "violated",
  지킴: "kept",
  해당없음: "notApplicable",
  모름: "unknown",
} as const satisfies Record<Judgment["result"], RuleVerdict["result"]>;

const UNKNOWN_PLACE: JudgedPlace = { project: null, work: null, branch: null };

const violatedIn = ({ judgments }: RuleProject) =>
  "violated" in judgments ? judgments.violated : 0;

export const buildRuleDetail = ({
  row,
  judgments,
  range,
  placeOf,
  projects,
}: {
  row: RuleRow;
  /** 줄을 센 판정이고 시험은 뺐다. 기간 밖의 것도 든다. */
  judgments: Judgment[];
  range: Range;
  /** 한 번 부른 판정을 대표하는 줄마다 하나다. 프로젝트를 모르는 줄은 없다. */
  placeOf: Map<Judgment, JudgedPlace>;
  /** 고른 프로젝트마다 하나다. */
  projects: { project: string; drifts: RuleDrift[]; rules: RepoRules[] }[];
}): Pick<
  RuleDetailResponse,
  "verdicts" | "ruleProjects" | "leftOutOfDrift"
> => {
  const verdicts = findPlacedVerdicts(
    judgments.filter(({ rule }) => rule === row.id),
  )
    .filter(({ judgment }) => isIn(range, judgment))
    .sort((a, b) => b.judgment.atMs - a.judgment.atMs)
    .map(({ judgment, places }) => ({
      judgment,
      places,
      ...(placeOf.get(judgment) ?? UNKNOWN_PLACE),
    }));
  const byProject = Map.groupBy(verdicts, ({ project }) => project);
  const isCounted = row.drifted !== null && "part" in row.drifted;

  const ownDrifts = projects.map(({ drifts, ...rest }) => ({
    ...rest,
    drifts: drifts.filter(({ rule }) => rule === row.id),
  }));

  const ruleProjects = ownDrifts.flatMap(
    ({ project, drifts, rules }): RuleProject[] => {
      const own = byProject.get(project) ?? [];
      const listed = rules
        .flatMap((repo) => repo.rules)
        .find(({ id }) => id === row.id);
      if (own.length === 0 && listed === undefined) return [];

      return [
        {
          project,
          judgments: countJudgments(own.map(({ judgment }) => judgment)),
          drifted: isCounted ? sumDrifts(drifts) : NO_RECORD,
          file: listed?.file ?? null,
          text: listed?.text ?? null,
        },
      ];
    },
  );

  return {
    verdicts: verdicts.map(({ judgment, project, work, branch, places }) => ({
      call: judgment.call,
      at: new Date(judgment.atMs).toISOString(),
      result: RESULT_KEYS[judgment.result],
      project,
      work,
      branch,
      places,
    })),
    ruleProjects: ruleProjects.sort(
      (a, b) =>
        violatedIn(b) - violatedIn(a) || (a.project < b.project ? -1 : 1),
    ),
    leftOutOfDrift: isCounted
      ? ownDrifts
          .flatMap(({ drifts }) => drifts)
          .reduce((sum, { leftOut }) => sum + leftOut, 0)
      : null,
  };
};
