import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { dayAt, dayQueries } from "@/entities/day";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";

import { failureReason, isServerSilent } from "../../model/failure-reason";
import { latestProject, type Project } from "../../model/latest-project";
import { EmptyProjects } from "../empty-projects";

const APP_NAME = "playback";

interface ShellFrame {
  /** 아직 받지 못했으면 `null`이다. */
  projects: Project[] | null;
  currentProject: string | null;
  /** 연 프로젝트가 없을 때의 화면 이름이다. */
  title?: string;
  children: ReactNode;
}

interface OpenedProject {
  projects: Project[];
  project: Project;
  /** 목록을 받은 날이다. */
  listedDay: string;
  /** 목록을 다시 받다 실패해 앞의 목록을 보이는 중일 때만 준다. */
  onListRetry: (() => void) | undefined;
}

interface ProjectGateProps {
  /** 주소의 프로젝트다. 주소에 없으면 `null`이다. */
  project: string | null;
  /** 받는 동안의 본문이다. */
  pendingBody: ReactNode;
  renderShell: (frame: ShellFrame) => ReactNode;
  /** 주소의 프로젝트가 목록에 없을 때 그린다. `latest`는 가장 늦게까지 일한 프로젝트다. */
  renderUnknown: (latest: Project) => ReactNode;
  children: (opened: OpenedProject) => ReactNode;
}

export const ProjectGate = (props: ProjectGateProps) => {
  const { project, pendingBody, renderShell } = props;

  return (
    <AsyncBoundary
      pendingFallback={renderShell({
        projects: null,
        currentProject: project,
        children: pendingBody,
      })}
      rejectedFallback={({ error, reset, isRetrying }) =>
        renderShell({
          projects: [],
          currentProject: null,
          title: APP_NAME,
          children: (
            <LoadFailure
              title="프로젝트 목록을 받지 못했다"
              error={error}
              isRetrying={isRetrying}
              onRetry={reset}
            />
          ),
        })
      }
    >
      <ListedProject {...props} />
    </AsyncBoundary>
  );
};

const ListedProject = ({
  project,
  pendingBody,
  renderShell,
  renderUnknown,
  children,
}: ProjectGateProps) => {
  const { data, isError, refetch } = useSuspenseQuery(dayQueries.projects());
  const { projects, measured } = data;
  const latest = latestProject(projects);
  const opened = projects.find(({ key }) => key === project);

  if (!latest) {
    return renderShell({
      projects: [],
      currentProject: null,
      title: APP_NAME,
      children: (
        <AsyncBoundary
          pendingFallback={pendingBody}
          rejectedFallback={({ error, reset, isRetrying }) => (
            <LoadFailure
              title="읽은 폴더를 받지 못했다"
              error={error}
              isRetrying={isRetrying}
              onRetry={reset}
            />
          )}
        >
          <EmptyProjects />
        </AsyncBoundary>
      ),
    });
  }

  if (!opened) {
    return (
      <>
        {renderUnknown(latest)}
        {renderShell({
          projects: null,
          currentProject: null,
          children: pendingBody,
        })}
      </>
    );
  }

  return children({
    projects,
    project: opened,
    listedDay: dayAt(Date.parse(measured.readAt)),
    onListRetry: isError ? () => void refetch() : undefined,
  });
};

interface LoadFailureProps {
  /** 서버가 답은 했을 때의 제목이다. */
  title: string;
  error: Error;
  isRetrying: boolean;
  onRetry: () => void;
}

const LoadFailure = ({
  title,
  error,
  isRetrying,
  onRetry,
}: LoadFailureProps) => (
  <Message
    place="page"
    title={isServerSilent(error) ? "서버에 닿지 못했다" : title}
    lines={[failureReason(error)]}
    action={<RetryButton isRetrying={isRetrying} onRetry={onRetry} />}
  />
);
