import type { ComponentProps } from "react";

import { CARD_GRID } from "../../config/card-grid";
import type { DashboardProject } from "../../model/project-card";
import { ProjectCard } from "../project-card";

interface ProjectCardsProps extends Omit<
  ComponentProps<typeof ProjectCard>,
  "project"
> {
  projects: DashboardProject[];
}

export const ProjectCards = ({ projects, ...card }: ProjectCardsProps) => (
  <ul aria-label="프로젝트별 요약" className={CARD_GRID}>
    {projects.map((project) => (
      <ProjectCard key={project.key} {...card} project={project} />
    ))}
  </ul>
);
