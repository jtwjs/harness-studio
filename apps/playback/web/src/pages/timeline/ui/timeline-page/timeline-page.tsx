import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import { dayAt, dayQueries } from "@/entities/day";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";

import { failureReason, isServerSilent } from "../../model/failure-reason";
import { latestProject } from "../../model/latest-project";
import type { TimelineSearch } from "../../model/timeline-search";
import { EmptyProjects } from "../empty-projects";
import { OpenedProject } from "../opened-project";
import { StageLanes } from "../stage-lanes";
import { TimelineShell } from "../timeline-shell";

const APP_NAME = "playback";
const LIST_FAILURE = "프로젝트 목록을 받지 못했다";

interface TimelinePageProps {
  /** `null`이면 가장 늦게까지 일한 프로젝트로 보낸다. */
  project: string | null;
  search: TimelineSearch;
}

export const TimelinePage = ({ project, search }: TimelinePageProps) => (
  <AsyncBoundary
    pendingFallback={<LoadingScreen project={project} />}
    rejectedFallback={({ error, reset }) => (
      <TimelineShell projects={[]} current={null} title={APP_NAME}>
        <LoadFailure title={LIST_FAILURE} error={error} onRetry={reset} />
      </TimelineShell>
    )}
  >
    <ProjectScreen project={project} search={search} />
  </AsyncBoundary>
);

const LoadingScreen = ({ project }: { project: string | null }) => (
  <TimelineShell projects={null} current={project}>
    <StageLanes isLoading />
  </TimelineShell>
);

const ProjectScreen = ({ project, search }: TimelinePageProps) => {
  const { data, isError, refetch } = useSuspenseQuery(dayQueries.projects());
  const { projects, measured } = data;
  const latest = latestProject(projects);
  const opened = projects.find(({ key }) => key === project);

  if (!latest) {
    return (
      <TimelineShell projects={[]} current={null} title={APP_NAME}>
        <AsyncBoundary
          pendingFallback={<StageLanes isLoading />}
          rejectedFallback={({ error, reset }) => (
            <LoadFailure
              title="읽은 폴더를 받지 못했다"
              error={error}
              onRetry={reset}
            />
          )}
        >
          <EmptyProjects />
        </AsyncBoundary>
      </TimelineShell>
    );
  }

  if (!opened) {
    return (
      <>
        <Navigate
          to="/p/$project/timeline"
          params={{ project: latest.key }}
          state={{ missing: project === null ? [] : ["project"] }}
          replace
        />
        <LoadingScreen project={null} />
      </>
    );
  }

  return (
    <OpenedProject
      projects={projects}
      project={opened}
      listedDay={dayAt(Date.parse(measured.readAt))}
      search={search}
      onListRetry={isError ? () => void refetch() : undefined}
    />
  );
};

interface LoadFailureProps {
  /** 서버가 답은 했을 때의 제목이다. */
  title: string;
  error: Error;
  onRetry: () => void;
}

const LoadFailure = ({ title, error, onRetry }: LoadFailureProps) => (
  <Message
    place="page"
    title={isServerSilent(error) ? "서버에 닿지 못했다" : title}
    lines={[failureReason(error)]}
    action={<Button onClick={onRetry}>다시 시도</Button>}
  />
);
