import type { ComponentProps } from "react";

import { dayQueries, useChangeEvents } from "@/entities/day";
import { useRefreshStatus } from "@/entities/rule";

import { useToday } from "../../model/use-today";
import { ProjectDay } from "../project-day";

interface OpenedProjectProps extends Omit<
  ComponentProps<typeof ProjectDay>,
  "today" | "isRefreshing"
> {
  /** 목록을 받은 날이다. */
  listedDay: string;
}

export const OpenedProject = ({ listedDay, ...opened }: OpenedProjectProps) => {
  const { project, day } = opened;
  const refreshStatus = useRefreshStatus();
  const { isRefreshing } = useChangeEvents({
    project: project.key,
    queryKey: dayQueries.project(project.key),
    onListChanged: refreshStatus,
  });
  const today = useToday({ project: project.key, day, listedDay });

  return (
    <ProjectDay
      {...opened}
      key={project.key}
      today={today}
      isRefreshing={isRefreshing}
    />
  );
};
