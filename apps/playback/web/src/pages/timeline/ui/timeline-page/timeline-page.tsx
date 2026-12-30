import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import { dayAt, dayQueries } from "@/entities/day";
import { AsyncBoundary } from "@/shared/ui/async-boundary";

import { latestProject } from "../../model/latest-project";
import type { TimelineSearch } from "../../model/timeline-search";
import { EmptyProjects } from "../empty-projects";
import { LoadFailure } from "../load-failure";
import { ProjectDay } from "../project-day";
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
  const { data, isError } = useSuspenseQuery(dayQueries.projects());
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
    <TimelineShell projects={projects} current={opened.key} isStale={isError}>
      <ProjectDay
        project={opened}
        today={dayAt(Date.parse(measured.readAt))}
        search={search}
      />
    </TimelineShell>
  );
};
