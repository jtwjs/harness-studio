import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayQueries } from "@/entities/day";

import { type AddedProject, addedProjects } from "./added-projects";
import { isListFileUnreadable } from "./failure-reason";
import type { Project } from "./latest-project";
import type { ListedProjects } from "./listed-projects";
import { projectOpening } from "./project-opening";
import {
  LIST_FAILED,
  LIST_UNREADABLE,
  type Unopened,
  unopenedOf,
} from "./unopened";

type ShellFrame = {
  /** 아직 받지 못했으면 `null`이다. */
  projects: AddedProject[] | null;
  currentProject: string | null;
  /** 연 프로젝트가 없을 때만 준다. */
  unopened?: Unopened;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중일 때만 준다. */
  onListRetry?: () => void;
};

interface ShellProjectsOptions {
  /** 주소의 프로젝트다. 주소에 없으면 `null`이다. */
  project: string | null;
  /** 프로젝트를 고르지 않은 화면을 열었다. */
  isOverview?: boolean;
}

interface ShellProjects {
  frame: ShellFrame;
  /** 연 것을 아직 모르면 `null`이다. */
  listed: ListedProjects | null;
  /** 연 것의 마지막 날과 목록을 받은 날이다. 연 것을 아직 모르면 `null`이다. */
  openedDays:
    (Pick<Project, "lastDay"> & Pick<ListedProjects, "listedDay">) | null;
}

const withoutOpened = (frame: ShellFrame): ShellProjects => ({
  frame,
  listed: null,
  openedDays: null,
});

const withoutList = (unopened: Unopened): ShellProjects =>
  withoutOpened({ projects: [], currentProject: null, unopened });

/** 두 목록은 본문의 `ProjectListGate`가 받고, 여기서는 받은 것을 읽기만 한다. */
export const useShellProjects = ({
  project,
  isOverview = false,
}: ShellProjectsOptions): ShellProjects => {
  const [lastError, setLastError] = useState<Error | null>(null);
  const { data, dataUpdatedAt, error, errorUpdateCount, refetch } = useQuery({
    ...dayQueries.projects(),
    enabled: false,
  });
  const found = useQuery({ ...dayQueries.found(), enabled: false });

  if (error && error !== lastError) setLastError(error);

  // 받은 것이 없으면 다시 받는 동안 `error`가 비지만, 본문은 실패한 까닭을 둔다.
  const shownError = error ?? (data ? null : lastError);
  if (shownError && isListFileUnreadable(shownError)) {
    return withoutList(LIST_UNREADABLE);
  }

  if (!data) {
    return errorUpdateCount > 0
      ? withoutList(LIST_FAILED)
      : withoutOpened({ projects: null, currentProject: project });
  }

  const list = { data, dataUpdatedAt };
  const projects = addedProjects({ list, found });
  const opening = projectOpening({ project, list, found });
  const onListRetry = error ? () => void refetch() : undefined;
  if (
    opening.state === "opened" ||
    (isOverview && opening.state === "no-match")
  ) {
    const { listed } = opening;
    const { lastDay } = listed.opened ?? listed.latest;

    return {
      frame: { projects, currentProject: project, onListRetry },
      listed,
      openedDays: { lastDay, listedDay: listed.listedDay },
    };
  }

  const unopened = unopenedOf(opening, projects.length > 0);
  if (!unopened) return withoutOpened({ projects: null, currentProject: null });

  return withoutOpened({
    projects,
    currentProject: opening.state === "opening" ? project : null,
    unopened,
    onListRetry,
  });
};
