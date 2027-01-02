import type { ComponentProps, ReactNode } from "react";

import type { Project } from "../../model/latest-project";
import type { ListedProjects } from "../../model/listed-projects";
import { ProjectListGate } from "../project-list-gate";

interface OpenedProject extends Pick<ListedProjects, "projects" | "listedDay"> {
  project: Project;
}

interface ProjectGateProps extends Omit<
  ComponentProps<typeof ProjectListGate>,
  "children"
> {
  /** 주소의 프로젝트가 추가한 목록에도 찾은 목록에도 없을 때 그린다. `latest`는 가장 늦게까지 일한 프로젝트다. */
  renderUnknown: (latest: Project) => ReactNode;
  children: (opened: OpenedProject) => ReactNode;
}

export const ProjectGate = ({
  renderUnknown,
  children,
  ...gate
}: ProjectGateProps) => (
  <ProjectListGate {...gate}>
    {({ opened, latest, ...listed }) =>
      opened ? (
        children({ ...listed, project: opened })
      ) : (
        <>
          {renderUnknown(latest)}
          {gate.pendingBody}
        </>
      )
    }
  </ProjectListGate>
);
