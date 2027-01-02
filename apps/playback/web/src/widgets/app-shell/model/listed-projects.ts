import { dayAt } from "@/entities/day";
import type { ProjectsResponse } from "@/shared/api";

import { latestProject, type Project } from "./latest-project";

export type ListedProjects = {
  projects: Project[];
  /** 주소의 프로젝트다. 주소에 없거나 목록에 없으면 `null`이다. */
  opened: Project | null;
  /** 가장 늦게까지 일한 프로젝트다. */
  latest: Project;
  /** 목록을 받은 날이다. */
  listedDay: string;
};

/** 프로젝트가 하나도 없으면 `null`이다. */
export const listedProjects = (
  { projects, measured }: ProjectsResponse,
  project: string | null,
): ListedProjects | null => {
  const latest = latestProject(projects);
  if (!latest) return null;

  return {
    projects,
    opened: projects.find(({ key }) => key === project) ?? null,
    latest,
    listedDay: dayAt(Date.parse(measured.readAt)),
  };
};
