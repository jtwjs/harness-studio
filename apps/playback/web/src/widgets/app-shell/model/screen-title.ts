import { type Overview, OVERVIEW_NAMES } from "../config/overview";
import type { ShellProject } from "./shell-link";

interface ScreenTitleOptions {
  overview: Overview | undefined;
  /** 아직 받지 못했으면 `null`이다. */
  projects: ShellProject[] | null;
  currentProject: string | null;
  /** 연 프로젝트가 없을 때의 화면 이름이다. 연 것을 받는 중이면 `null`이다. */
  title: string | null | undefined;
}

/** 아직 모르면 `null`이다. */
export const screenTitle = ({
  overview,
  projects,
  currentProject,
  title,
}: ScreenTitleOptions): string | null => {
  if (overview === "harness") return OVERVIEW_NAMES.harness;
  if (overview === "dashboard") return title ?? OVERVIEW_NAMES.dashboard;
  if (!projects || title === null) return null;

  const current = projects.find(({ key }) => key === currentProject);

  return current?.name ?? title ?? "프로젝트 없음";
};
