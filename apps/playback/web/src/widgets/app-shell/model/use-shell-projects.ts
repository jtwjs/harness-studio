import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayQueries } from "@/entities/day";

import { isListFileUnreadable } from "./failure-reason";
import type { Project } from "./latest-project";
import { type ListedProjects, listedProjects } from "./listed-projects";
import {
  LIST_FAILED,
  LIST_UNREADABLE,
  NONE_ADDED,
  type Unopened,
} from "./unopened";

type ShellFrame = {
  /** 아직 받지 못했으면 `null`이다. */
  projects: Project[] | null;
  currentProject: string | null;
  /** 연 프로젝트가 없을 때만 준다. */
  unopened?: Unopened;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중일 때만 준다. */
  onListRetry?: () => void;
};

interface ShellProjectsOptions {
  /** 주소의 프로젝트다. 주소에 없으면 `null`이다. */
  project: string | null;
  /** 프로젝트가 아니라 Harness를 열었다. */
  isHarness?: boolean;
}

interface ShellProjects {
  frame: ShellFrame;
  /** 연 것을 아직 모르면 `null`이다. */
  listed: ListedProjects | null;
  /** 연 것의 마지막 날과 목록을 받은 날이다. 연 것을 아직 모르면 `null`이다. */
  openedDays:
    (Pick<Project, "lastDay"> & Pick<ListedProjects, "listedDay">) | null;
}

const withoutOpened = (
  unopened: Unopened,
  projects: Project[] = [],
): ShellProjects => ({
  frame: { projects, currentProject: null, unopened },
  listed: null,
  openedDays: null,
});

/** 두 목록은 본문의 `ProjectListGate`가 받고, 여기서는 받은 것을 읽기만 한다. */
export const useShellProjects = ({
  project,
  isHarness = false,
}: ShellProjectsOptions): ShellProjects => {
  const [lastError, setLastError] = useState<Error | null>(null);
  const { data, error, errorUpdateCount, refetch } = useQuery({
    ...dayQueries.projects(),
    enabled: false,
  });
  const found = useQuery({ ...dayQueries.found(), enabled: false });

  if (error && error !== lastError) setLastError(error);

  // 받은 것이 없으면 다시 받는 동안 `error`가 비지만, 본문은 실패한 까닭을 둔다.
  const shownError = error ?? (data ? null : lastError);
  if (shownError && isListFileUnreadable(shownError)) {
    return withoutOpened(LIST_UNREADABLE);
  }

  if (!data) {
    return errorUpdateCount > 0
      ? withoutOpened(LIST_FAILED)
      : {
          frame: { projects: null, currentProject: project },
          listed: null,
          openedDays: null,
        };
  }

  const listed = listedProjects(data, project);
  const shown = isHarness ? listed?.latest : listed?.opened;
  if (!listed || !shown) {
    const menuNote = listed ? undefined : NONE_ADDED.menuNote;
    const notAdded = found.data?.projects.find(({ key }) => key === project);
    if (notAdded) {
      return withoutOpened(
        { reason: "not-added", title: notAdded.name, menuNote },
        listed?.projects,
      );
    }

    const hasFoundFailed = !found.data && found.errorUpdateCount > 0;
    const isFinding = project !== null && !found.data && !hasFoundFailed;
    if (!listed && !isFinding) return withoutOpened(NONE_ADDED);
    if (listed && project !== null && hasFoundFailed) {
      return withoutOpened(LIST_FAILED, listed.projects);
    }

    return {
      frame: { projects: null, currentProject: null },
      listed: null,
      openedDays: null,
    };
  }

  return {
    frame: {
      projects: listed.projects,
      currentProject: project,
      onListRetry: error ? () => void refetch() : undefined,
    },
    listed,
    openedDays: { lastDay: shown.lastDay, listedDay: listed.listedDay },
  };
};
