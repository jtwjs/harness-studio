import type { ComponentProps, ReactNode } from "react";

import type { Project } from "../../model/latest-project";
import { ProjectListGate } from "../project-list-gate";

type ListGateProps = ComponentProps<typeof ProjectListGate>;
type ListedProjects = Parameters<ListGateProps["children"]>[0];

interface OpenedProject extends Omit<ListedProjects, "latest"> {
  project: Project;
}

interface ProjectGateProps extends Omit<ListGateProps, "children"> {
  /** 주소의 프로젝트가 목록에 없을 때 그린다. `latest`는 가장 늦게까지 일한 프로젝트다. */
  renderUnknown: (latest: Project) => ReactNode;
  children: (opened: OpenedProject) => ReactNode;
}

export const ProjectGate = ({
  renderUnknown,
  children,
  ...gate
}: ProjectGateProps) => (
  <ProjectListGate {...gate}>
    {({ latest, ...listed }) => {
      const opened = listed.projects.find(({ key }) => key === gate.project);
      if (opened) return children({ ...listed, project: opened });

      return (
        <>
          {renderUnknown(latest)}
          {gate.renderShell({
            projects: null,
            currentProject: null,
            children: gate.pendingBody,
          })}
        </>
      );
    }}
  </ProjectListGate>
);
