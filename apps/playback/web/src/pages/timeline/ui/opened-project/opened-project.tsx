import { useChangeEvents } from "@/entities/day";
import type { DayAction } from "@/shared/api";

import { FLOOR_ID } from "../../lib/block-id";
import type { Project } from "../../model/latest-project";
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
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중이다. */
  isStale: boolean;
}

export const OpenedProject = ({
  projects,
  project,
  listedDay,
  search,
  isStale,
}: OpenedProjectProps) => {
  const day = search.day ?? project.lastDay ?? listedDay;
  const { replaceView } = useTimelineAddress();
  const { isRefreshing } = useChangeEvents(project.key);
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
      current={project.key}
      isStale={isStale}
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
    >
      <ProjectDay
        key={project.key}
        project={project}
        today={today}
        search={search}
        isRefreshing={isRefreshing}
      />
    </TimelineShell>
  );
};
