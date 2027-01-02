import { Navigate } from "@tanstack/react-router";

import { useOpenedDay } from "@/entities/day";
import type { DayAction } from "@/shared/api";
import { ProjectGate, useShellProjects } from "@/widgets/app-shell";

import { FLOOR_ID } from "../../config/timeline";
import type { TimelineSearch } from "../../model/timeline-search";
import { useBrowserZoomBlock } from "../../model/use-browser-zoom-block";
import { useSelectedAction } from "../../model/use-selected-action";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { ActionDetail } from "../action-detail";
import { OpenedProject } from "../opened-project";
import { StageLanes } from "../stage-lanes";
import { TimelineShell } from "../timeline-shell";

interface TimelinePageProps {
  /** `null`이면 가장 늦게까지 일한 프로젝트로 보낸다. */
  project: string | null;
  search: TimelineSearch;
}

export const TimelinePage = ({ project, search }: TimelinePageProps) => {
  const { replaceView } = useTimelineAddress();
  const { frame, listed } = useShellProjects({ project });
  const day = useOpenedDay({
    project,
    listed: listed?.opened ? { ...listed, ...listed.opened } : null,
    addressDay: search.day,
  });
  const selected = useSelectedAction({ project, day, call: search.action });
  useBrowserZoomBlock();

  const select = (key: string, { call, startedAt }: DayAction) =>
    replaceView(key, {
      ...search,
      action: call,
      at: Date.parse(startedAt),
    });
  const close = (key: string, { startedAt }: DayAction) =>
    replaceView(key, {
      ...search,
      action: undefined,
      at: search.at ?? Date.parse(startedAt),
    });

  return (
    <TimelineShell
      {...frame}
      day={day}
      detail={
        project !== null && listed && selected
          ? {
              id: selected.action.call,
              ownerId: FLOOR_ID,
              content: (
                <ActionDetail
                  day={selected.day}
                  action={selected.action}
                  onSelect={(action) => select(project, action)}
                  onClose={() => close(project, selected.action)}
                />
              ),
              onClose: () => close(project, selected.action),
            }
          : undefined
      }
    >
      <ProjectGate
        project={project}
        pendingBody={<StageLanes isLoading />}
        renderUnknown={(latest) => (
          <Navigate
            to="/p/$project/timeline"
            params={{ project: latest.key }}
            state={{ missing: project === null ? [] : ["project"] }}
            replace
          />
        )}
      >
        {(opened) =>
          day !== undefined && (
            <OpenedProject
              project={opened.project}
              day={day}
              listedDay={opened.listedDay}
              search={search}
            />
          )
        }
      </ProjectGate>
    </TimelineShell>
  );
};
