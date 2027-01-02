import type { FoundProjectsResponse, ProjectPick } from "@/shared/api";

import { shiftDay } from "./calendar-day.ts";
import { dayAt } from "./format-time.ts";

const RECENT_DAYS = 7;

const lastDayOf = ({ lastDay }: ProjectPick) => lastDay ?? "";

/** 오늘을 넣어 최근 7일에 기록이 있는 것이다. */
export const recentProjects = ({
  projects,
  measured,
}: FoundProjectsResponse): ProjectPick[] => {
  const firstDay = shiftDay(
    dayAt(Date.parse(measured.readAt)),
    1 - RECENT_DAYS,
  );

  return projects
    .filter((project) => lastDayOf(project) >= firstDay)
    .toSorted((a, b) => lastDayOf(b).localeCompare(lastDayOf(a)));
};
