import { Navigate } from "@tanstack/react-router";

import { ProjectGate } from "@/widgets/app-shell";

import type { TimelineSearch } from "../../model/timeline-search";
import { useBrowserZoomBlock } from "../../model/use-browser-zoom-block";
import { OpenedProject } from "../opened-project";
import { StageLanes } from "../stage-lanes";
import { TimelineShell } from "../timeline-shell";

interface TimelinePageProps {
  /** `null`이면 가장 늦게까지 일한 프로젝트로 보낸다. */
  project: string | null;
  search: TimelineSearch;
}

export const TimelinePage = ({ project, search }: TimelinePageProps) => {
  useBrowserZoomBlock();

  return (
    <ProjectGate
      project={project}
      pendingBody={<StageLanes isLoading />}
      renderShell={(frame) => <TimelineShell {...frame} day={search.day} />}
      renderUnknown={(latest) => (
        <Navigate
          to="/p/$project/timeline"
          params={{ project: latest.key }}
          state={{ missing: project === null ? [] : ["project"] }}
          replace
        />
      )}
    >
      {(opened) => <OpenedProject {...opened} search={search} />}
    </ProjectGate>
  );
};
