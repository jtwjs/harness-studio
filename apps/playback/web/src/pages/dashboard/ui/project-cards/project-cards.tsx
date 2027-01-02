import type { ComponentProps } from "react";

import { CARD_GRID } from "../../config/card-grid";
import { type DashboardProject, hasNoRecord } from "../../model/project-card";
import { ProjectCard } from "../project-card";

interface ProjectCardsProps extends Omit<
  ComponentProps<typeof ProjectCard>,
  "project"
> {
  projects: DashboardProject[];
}

export const ProjectCards = ({ projects, ...card }: ProjectCardsProps) => (
  <>
    {projects.every(hasNoRecord) && (
      <div className="flex h-41 flex-col items-center justify-center gap-1 rounded-xl border border-line bg-surface px-4 text-center">
        <p className="text-body font-medium text-ink">
          이 기간의 기록이 없어요
        </p>
        <p className="text-label text-ink-mute">
          기간을 바꾸면 다른 날의 기록을 볼 수 있어요
        </p>
      </div>
    )}
    <ul aria-label="프로젝트별 요약" className={CARD_GRID}>
      {projects.map((project) => (
        <ProjectCard key={project.key} {...card} project={project} />
      ))}
    </ul>
  </>
);
