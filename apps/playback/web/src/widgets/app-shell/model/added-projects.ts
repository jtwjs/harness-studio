import type {
  FoundProjectsResponse,
  ProjectPick,
  ProjectsResponse,
} from "@/shared/api";

import type { Project } from "./latest-project";

export type AddedProject = Pick<Project, "key" | "name" | "short"> & {
  hasRecords: boolean;
};

type Received<Data> = { data: Data; dataUpdatedAt: number };

export interface AddedProjectsOptions {
  list: Received<ProjectsResponse>;
  found: Received<FoundProjectsResponse | undefined>;
}

const addedProject = ({
  key,
  name,
  short,
  lastDay,
}: Project | ProjectPick): AddedProject => ({
  key,
  name,
  short,
  hasRecords: lastDay !== null,
});

/** 두 목록 가운데 늦게 바뀐 것을 따른다. 저장의 답은 찾은 목록에만 적혀, 목록을 다시 받을 때까지 그것이 늦다. */
export const addedProjects = ({
  list,
  found,
}: AddedProjectsOptions): AddedProject[] => {
  const { projects } = list.data;
  if (!found.data || found.dataUpdatedAt < list.dataUpdatedAt) {
    return projects.map(addedProject);
  }

  const listed = new Map(projects.map((project) => [project.key, project]));

  return found.data.projects
    .filter(({ isAdded }) => isAdded)
    .map((project) => addedProject(listed.get(project.key) ?? project));
};
