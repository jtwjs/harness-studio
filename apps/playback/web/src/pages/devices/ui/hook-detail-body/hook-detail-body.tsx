import { useSuspenseQuery } from "@tanstack/react-query";

import { NEXT_WORDS, ruleQueries } from "@/entities/rule";
import type { RuleDetailResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import type { Project } from "@/widgets/app-shell";

import {
  blockedCount,
  driftedProjects,
  isOverBlocked,
} from "../../model/detail-counts";
import { projectNameIn } from "../../model/hook-groups";
import { BlockedScenes } from "../blocked-scenes";
import { DetailSection } from "../detail-section";
import { RatioValue } from "../ratio-value";

const NEXTS = "바로 다음 차례";
const DRIFTED = "어긋난 작업";
const PATTERNS = "막은 패턴";
const MOST_SQUARES = 9;

interface HookDetailBodyProps {
  query: ReturnType<typeof ruleQueries.detail>;
  projects: Project[];
  /** 프로젝트마다의 줄을 둔다. */
  hasProjects: boolean;
  openedScene: string | undefined;
  onSceneToggle: (scene: string) => void;
}

export const HookDetailBody = ({
  query,
  projects,
  hasProjects,
  openedScene,
  onSceneToggle,
}: HookDetailBodyProps) => {
  const { data, dataUpdatedAt } = useSuspenseQuery(query);
  const { row, byProject, patterns, nextCounts, scenes } = data;
  const blocks = blockedCount(row);
  const shownProjects = hasProjects && byProject ? byProject : [];

  return (
    <>
      {blocks !== null && nextCounts !== null && nextCounts.length > 0 && (
        <DetailSection title={NEXTS}>
          <NextList nextCounts={nextCounts} blocks={blocks} />
        </DetailSection>
      )}
      {row.drifted && (
        <DetailSection
          title={DRIFTED}
          headSlot={
            <>
              <RatioValue ratio={row.drifted} />
              {shownProjects.length > 0 && (
                <span className="ml-auto">
                  {projectCountWords(shownProjects)}
                </span>
              )}
            </>
          }
        >
          {shownProjects.length > 0 && (
            <ul aria-label="프로젝트마다의 어긋난 작업">
              {shownProjects.map((counts) => (
                <ProjectLine
                  key={counts.project}
                  {...counts}
                  name={projectNameIn(projects, counts.project)}
                />
              ))}
            </ul>
          )}
        </DetailSection>
      )}
      {patterns !== null && patterns.length > 0 && (
        <DetailSection
          title={PATTERNS}
          headSlot={
            isOverBlocked(data) && (
              <span className="text-ink-mute">
                한 번에 여러 패턴이 막아 더한 값이 막음보다 크다
              </span>
            )
          }
        >
          <ul aria-label={PATTERNS}>
            {patterns.map(({ pattern, blocked }) => (
              <li
                key={pattern}
                className="flex min-h-5 items-baseline justify-between gap-4"
              >
                <span
                  className={cn(
                    "min-w-0 wrap-anywhere",
                    pattern === ""
                      ? "text-ink-mute"
                      : "font-mono text-value-small text-ink",
                  )}
                >
                  {pattern === "" ? "상세 없음" : pattern}
                </span>
                <span className="font-mono text-value-small font-semibold text-ink">
                  {formatCount(blocked)}
                </span>
              </li>
            ))}
          </ul>
        </DetailSection>
      )}
      {scenes.length > 0 && (
        <BlockedScenes
          scenes={scenes}
          detail={{ queryKey: query.queryKey, updatedAt: dataUpdatedAt }}
          openedScene={openedScene}
          onSceneToggle={onSceneToggle}
        />
      )}
    </>
  );
};

type ProjectCounts = NonNullable<RuleDetailResponse["byProject"]>[number];

const projectCountWords = (byProject: ProjectCounts[]) => {
  const { part, whole } = driftedProjects(byProject);

  return `프로젝트 ${formatCount(part)}/${formatCount(whole)}`;
};

interface NextListProps {
  nextCounts: NonNullable<RuleDetailResponse["nextCounts"]>;
  /** 이 훅의 막음이다. */
  blocks: number;
}

const NextList = ({ nextCounts, blocks }: NextListProps) => (
  <ul aria-label={NEXTS}>
    {nextCounts.map(({ next, blocked }) => (
      <li key={next} className="flex h-5 items-center">
        <span className="w-26 shrink-0 whitespace-nowrap">
          {NEXT_WORDS[next].word}
        </span>
        <span aria-hidden className="w-45 shrink-0 border-b border-ink">
          <span
            className="block h-1.75 min-w-0.5 bg-ink"
            style={{ width: `${(blocked / blocks) * 100}%` }}
          />
        </span>
        <span className="ml-auto">
          <RatioValue ratio={{ part: blocked, whole: blocks }} isSmall />
        </span>
      </li>
    ))}
  </ul>
);

interface ProjectLineProps extends Omit<ProjectCounts, "project"> {
  name: string;
}

const ProjectLine = ({ name, blocked, drifted }: ProjectLineProps) => (
  <li className="flex h-5 items-center">
    <span title={name} className="w-26 shrink-0 truncate pr-2">
      {name}
    </span>
    <span aria-hidden className="flex w-26 shrink-0 gap-1">
      {"part" in drifted &&
        Array.from(
          { length: Math.min(drifted.part, MOST_SQUARES) },
          (_, index) => <span key={index} className="size-2 bg-ink" />,
        )}
    </span>
    <span className="ml-auto flex min-w-14 justify-between gap-1">
      <span className="text-ink-mute">막음</span>
      <span
        className={cn(
          "font-mono text-value-small",
          blocked > 0 ? "font-semibold text-ink" : "text-ink-mute",
        )}
      >
        {formatCount(blocked)}
      </span>
    </span>
    <span className="flex min-w-16 justify-end pl-2">
      <RatioValue ratio={drifted} isSmall />
    </span>
  </li>
);
