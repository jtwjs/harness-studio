import { Navigate } from "@tanstack/react-router";
import type { ComponentProps } from "react";

import { ProjectGate, ProjectListGate } from "@/widgets/app-shell";

import { DEFAULT_DAYS, type DevicesSearch } from "../../model/devices-search";
import { hasProjectColumn } from "../../model/hook-columns";
import { DevicesFrame } from "../devices-frame";
import { DevicesShell } from "../devices-shell";
import { OpenedDevices } from "../opened-devices";

interface DevicesPageProps {
  /** `null`이면 Harness다. 모든 프로젝트의 것을 보인다. */
  project: string | null;
  search: DevicesSearch;
}

export const DevicesPage = ({ project, search }: DevicesPageProps) => {
  const gate: Pick<
    ComponentProps<typeof ProjectListGate>,
    "project" | "pendingBody" | "renderShell"
  > = {
    project,
    pendingBody: (
      <DevicesFrame
        loading={{
          days: search.days ?? DEFAULT_DAYS,
          hasProjects: hasProjectColumn(project, search),
          isDetailOpen: search.hook !== undefined,
        }}
      />
    ),
    renderShell: (frame) => (
      <DevicesShell
        {...frame}
        isHarness={project === null}
        days={search.days}
        day={search.day}
        isListPending={frame.projects === null}
      />
    ),
  };

  return project === null ? (
    <ProjectListGate {...gate}>
      {({ latest, ...listed }) => (
        <OpenedDevices
          {...listed}
          project={null}
          lastDay={latest.lastDay}
          search={search}
        />
      )}
    </ProjectListGate>
  ) : (
    <ProjectGate
      {...gate}
      renderUnknown={(latest) => (
        <Navigate
          to="/p/$project/devices"
          params={{ project: latest.key }}
          search={{ days: search.days }}
          state={{ missing: ["project"] }}
          replace
        />
      )}
    >
      {({ project: opened, ...listed }) => (
        <OpenedDevices
          {...listed}
          project={opened.key}
          lastDay={opened.lastDay}
          search={search}
        />
      )}
    </ProjectGate>
  );
};
