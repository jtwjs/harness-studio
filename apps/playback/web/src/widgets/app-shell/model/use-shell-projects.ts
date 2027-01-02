import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";

import type { Project } from "./latest-project";
import { type ListedProjects, listedProjects } from "./listed-projects";

const APP_NAME = "playback";

type ShellFrame = {
  /** 아직 받지 못했으면 `null`이다. */
  projects: Project[] | null;
  currentProject: string | null;
  /** 연 프로젝트가 없을 때의 화면 이름이다. */
  title?: string;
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

const NO_PROJECTS: ShellFrame = {
  projects: [],
  currentProject: null,
  title: APP_NAME,
};

/** 목록은 본문의 `ProjectListGate`가 받고, 여기서는 받은 것을 읽기만 한다. */
export const useShellProjects = ({
  project,
  isHarness = false,
}: ShellProjectsOptions): ShellProjects => {
  const { data, isError, errorUpdateCount, refetch } = useQuery({
    ...dayQueries.projects(),
    enabled: false,
  });

  if (!data) {
    // 다시 받는 동안에도 본문은 실패한 까닭을 둔다.
    const hasFailed = errorUpdateCount > 0;

    return {
      frame: hasFailed
        ? NO_PROJECTS
        : { projects: null, currentProject: project },
      listed: null,
      openedDays: null,
    };
  }

  const listed = listedProjects(data, project);
  if (!listed) return { frame: NO_PROJECTS, listed: null, openedDays: null };

  const shown = isHarness ? listed.latest : listed.opened;
  if (!shown) {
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
      onListRetry: isError ? () => void refetch() : undefined,
    },
    listed,
    openedDays: { lastDay: shown.lastDay, listedDay: listed.listedDay },
  };
};
