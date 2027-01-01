import type { RuleDetailResponse } from "@/shared/api";

export type RuleProject = NonNullable<
  RuleDetailResponse["ruleProjects"]
>[number];

const distinctTexts = (projects: RuleProject[]) => [
  ...new Set(projects.flatMap(({ text }) => text ?? [])),
];

/** 글이 없거나 프로젝트끼리 다르면 `null`이다. */
export const sharedText = (projects: RuleProject[]): string | null => {
  const [text, ...others] = distinctTexts(projects);

  return text !== undefined && others.length === 0 ? text : null;
};

export const hasNoText = (projects: RuleProject[]): boolean =>
  distinctTexts(projects).length === 0;

export const hasSplitTexts = (projects: RuleProject[]): boolean =>
  distinctTexts(projects).length > 1;

type ProjectText = { text: string } | { sameAs: string };

/** 프로젝트끼리 글이 다를 때만 글을 붙인다. 앞에 나온 글이면 그 프로젝트를 가리킨다. */
export const withOwnTexts = (
  projects: RuleProject[],
): (RuleProject & { own: ProjectText | null })[] => {
  const isSplit = hasSplitTexts(projects);

  return projects.map((counts) => {
    const { project, text } = counts;
    if (!isSplit || text === null) return { ...counts, own: null };

    const first = projects.find((other) => other.text === text);

    return {
      ...counts,
      own:
        first === undefined || first.project === project
          ? { text }
          : { sameAs: first.project },
    };
  });
};
