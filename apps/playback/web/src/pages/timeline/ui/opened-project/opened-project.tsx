import { dayQueries, useChangeEvents, useOpenedDay } from "@/entities/day";
import type { DayAction } from "@/shared/api";
import type { Project } from "@/widgets/app-shell";

import { FLOOR_ID } from "../../config/timeline";
import type { TimelineSearch } from "../../model/timeline-search";
import { useSelectedAction } from "../../model/use-selected-action";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { useToday } from "../../model/use-today";
import { ActionDetail } from "../action-detail";
import { ProjectDay } from "../project-day";
import { TimelineShell } from "../timeline-shell";

interface OpenedProjectProps {
  projects: Project[];
  project: Project;
  /** 목록을 받은 날이다. */
  listedDay: string;
  search: TimelineSearch;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중일 때만 준다. */
  onListRetry: (() => void) | undefined;
}

export const OpenedProject = ({
  projects,
  project,
  listedDay,
  search,
  onListRetry,
}: OpenedProjectProps) => {
  const { replaceView } = useTimelineAddress();
  const { isRefreshing } = useChangeEvents({
    project: project.key,
    queryKey: dayQueries.project(project.key),
  });
  const day = useOpenedDay({ project, addressDay: search.day, listedDay });
  const today = useToday({ project: project.key, day, listedDay });
  const selected = useSelectedAction({
    project: project.key,
    day,
    call: search.action,
  });

  const select = ({ call, startedAt }: DayAction) =>
    replaceView(project.key, {
      ...search,
      action: call,
      at: Date.parse(startedAt),
    });
  const close = ({ startedAt }: DayAction) =>
    replaceView(project.key, {
      ...search,
      action: undefined,
      at: search.at ?? Date.parse(startedAt),
    });

  return (
    <TimelineShell
      projects={projects}
      currentProject={project.key}
      day={day}
      detail={
        selected
          ? {
              id: selected.action.call,
              ownerId: FLOOR_ID,
              content: (
                <ActionDetail
                  day={selected.day}
                  action={selected.action}
                  onSelect={select}
                  onClose={() => close(selected.action)}
                />
              ),
              onClose: () => close(selected.action),
            }
          : undefined
      }
      onListRetry={onListRetry}
    >
      <ProjectDay
        key={project.key}
        project={project}
        day={day}
        today={today}
        search={search}
        isRefreshing={isRefreshing}
      />
    </TimelineShell>
  );
};
