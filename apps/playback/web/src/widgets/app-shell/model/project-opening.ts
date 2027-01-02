import type { ProjectPick } from "@/shared/api";

import { addedProjects, type AddedProjectsOptions } from "./added-projects";
import { type ListedProjects, listedProjects } from "./listed-projects";

/**
 * 주소의 프로젝트를 열 수 있는지와, 못 열면 그 까닭이다.
 * `opening`은 방금 추가해 목록에는 아직 없는 것이다.
 * `no-match`는 주소에 프로젝트가 없거나, 그 프로젝트가 두 목록에 다 없는 것이다.
 */
export type ProjectOpening =
  | { state: "opened" | "no-match"; listed: ListedProjects }
  | { state: "not-added"; project: ProjectPick }
  | { state: "opening" | "finding" | "find-failed" | "none-added" };

interface ProjectOpeningOptions extends AddedProjectsOptions {
  /** 주소의 프로젝트다. 주소에 없으면 `null`이다. */
  project: string | null;
  found: AddedProjectsOptions["found"] & { errorUpdateCount: number };
}

export const projectOpening = ({
  project,
  list,
  found,
}: ProjectOpeningOptions): ProjectOpening => {
  const listed = listedProjects(list.data, project);
  if (addedProjects({ list, found }).some(({ key }) => key === project)) {
    return listed?.opened ? { state: "opened", listed } : { state: "opening" };
  }

  const notAdded = found.data?.projects.find(({ key }) => key === project);
  if (notAdded) return { state: "not-added", project: notAdded };

  if (project !== null && !found.data) {
    if (found.errorUpdateCount === 0) return { state: "finding" };
    if (listed) return { state: "find-failed" };
  }

  return listed ? { state: "no-match", listed } : { state: "none-added" };
};
