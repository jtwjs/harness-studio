import type { RuleDetailResponse, RuleRow } from "@/shared/api";

/** 한 번에 여러 패턴이 막으면 패턴마다의 수를 더한 값이 막음보다 크다. */
export const isOverBlocked = ({
  row: { blocked },
  patterns,
}: Pick<RuleDetailResponse, "row" | "patterns">): boolean =>
  "value" in blocked &&
  (patterns ?? []).reduce((sum, pattern) => sum + pattern.blocked, 0) >
    blocked.value;

/** 어긋난 작업이 있는 프로젝트의 수와 모든 프로젝트의 수다. */
export const driftedProjects = (
  byProject: NonNullable<RuleDetailResponse["byProject"]>,
) => ({
  part: byProject.filter(({ drifted }) => "part" in drifted && drifted.part > 0)
    .length,
  whole: byProject.length,
});

/** 막음의 수를 모르면 `null`이다. */
export const blockedCount = ({ blocked }: RuleRow): number | null =>
  "value" in blocked ? blocked.value : null;
