import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";

import type { AddedProject } from "./added-projects";

const parentOf = (folder: string) => folder.split("/").at(-2) ?? "";

/** 이름이 겹치는 프로젝트마다 윗폴더의 이름이다. 열쇠는 프로젝트의 `key`다. */
export const useParentFolders = (
  projects: AddedProject[] | null,
): Map<string, string> => {
  const names = projects?.map(({ name }) => name) ?? [];
  const twins = new Set(
    names.filter((name, index) => names.indexOf(name) !== index),
  );
  const { data } = useQuery({
    ...dayQueries.found(),
    enabled: twins.size > 0,
  });

  return new Map(
    data?.projects
      .filter(({ name, isAdded }) => isAdded && twins.has(name))
      .map(({ key, folder }) => [key, parentOf(folder)]),
  );
};
