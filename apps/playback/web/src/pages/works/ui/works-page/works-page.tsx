import { Navigate } from "@tanstack/react-router";

import { ProjectGate } from "@/widgets/app-shell";

import type { WorksSearch } from "../../model/works-search";
import { OpenedWorks } from "../opened-works";
import { WorksFrame } from "../works-frame";
import { WorksShell } from "../works-shell";

interface WorksPageProps {
  project: string;
  search: WorksSearch;
}

export const WorksPage = ({ project, search }: WorksPageProps) => (
  <ProjectGate
    project={project}
    pendingBody={<WorksFrame loadingDays={search.days ?? 1} />}
    renderShell={(frame) => (
      <WorksShell {...frame} days={search.days} day={search.day} />
    )}
    renderUnknown={(latest) => (
      <Navigate
        to="/p/$project/works"
        params={{ project: latest.key }}
        search={{ days: search.days }}
        state={{ missing: ["project"] }}
        replace
      />
    )}
  >
    {(opened) => <OpenedWorks {...opened} search={search} />}
  </ProjectGate>
);
