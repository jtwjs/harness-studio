import type { DayAction } from "@/shared/api";

import { blockId } from "../../lib/block-id";
import type { Project } from "../../model/latest-project";
import type { TimelineSearch } from "../../model/timeline-search";
import { useSelectedAction } from "../../model/use-selected-action";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { ActionDetail } from "../action-detail";
import { ProjectDay } from "../project-day";
import { TimelineShell } from "../timeline-shell";

interface OpenedProjectProps {
  projects: Project[];
  project: Project;
  /** 서버가 기록을 읽은 날이다. 이 뒤의 날은 아직 오지 않았다. */
  today: string;
  search: TimelineSearch;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중이다. */
  isStale: boolean;
}

export const OpenedProject = ({
  projects,
  project,
  today,
  search,
  isStale,
}: OpenedProjectProps) => {
  const { replaceView } = useTimelineAddress();
  const selected = useSelectedAction({
    project: project.key,
    day: search.day ?? project.lastDay ?? today,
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
              ownerId: blockId(selected.action.call),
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
      <ProjectDay project={project} today={today} search={search} />
    </TimelineShell>
  );
};
