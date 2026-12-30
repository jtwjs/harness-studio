import type { ProjectsResponse } from "@/shared/api";

export type Project = ProjectsResponse["projects"][number];

export const latestProject = (projects: Project[]): Project | undefined =>
  projects.toSorted((one, other) =>
    (other.lastDay ?? "").localeCompare(one.lastDay ?? ""),
  )[0];
