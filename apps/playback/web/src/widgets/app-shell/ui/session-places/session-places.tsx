import { useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { formatCount } from "@/shared/lib/format-count";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { Skeleton } from "@/shared/ui/skeleton";
import { RetryButton } from "@/shared/ui/retry-button";

import { failureReason } from "../../model/failure-reason";
import type { Project } from "../../model/latest-project";

interface SessionPlacesProps {
  projects: Project[];
}

export const SessionPlaces = ({ projects }: SessionPlacesProps) => (
  <AsyncBoundary
    pendingFallback={<Skeleton width={160} />}
    rejectedFallback={({ error, reset, isRetrying }) => (
      <PlacesFailure error={error} isRetrying={isRetrying} onRetry={reset} />
    )}
  >
    <PlacedSessions projects={projects} />
  </AsyncBoundary>
);

const PlacedSessions = ({ projects }: SessionPlacesProps) => {
  const { data, error, isFetching, refetch } = useSuspenseQuery(
    dayQueries.places(),
  );
  const { guessed, unknown } = data;
  const nameOf = (project: string) =>
    projects.find(({ key }) => key === project)?.name ?? project;

  return (
    <>
      {error && (
        <PlacesFailure
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      )}
      {guessed.length > 0 && (
        <section className="flex flex-col gap-1 text-label">
          <h3 className="font-semibold text-ink">
            지워진 폴더의 이름으로 짐작해 합친 세션 (추정)
          </h3>
          <ul className="flex flex-col gap-1">
            {guessed.map(({ project, sessions }) => (
              <li key={project} className="wrap-anywhere">
                {`${nameOf(project)} 세션 ${formatCount(sessions)}`}
              </li>
            ))}
          </ul>
        </section>
      )}
      {unknown.sessions > 0 && (
        <section className="flex flex-col gap-1 text-label">
          <h3 className="font-semibold text-ink">
            어느 프로젝트인지 몰라 뺀 세션
          </h3>
          <p>
            {[
              `세션 ${formatCount(unknown.sessions)}`,
              `행동 ${formatCount(unknown.actions)}`,
              ...(unknown.lastDay === null
                ? []
                : [`마지막 ${unknown.lastDay}`]),
            ].join(" · ")}
          </p>
        </section>
      )}
    </>
  );
};

interface PlacesFailureProps {
  error: Error;
  isRetrying: boolean;
  onRetry: () => void;
}

const PlacesFailure = ({ error, isRetrying, onRetry }: PlacesFailureProps) => (
  <Message
    place="panel"
    title="지워진 폴더의 세션을 받지 못했다"
    lines={[failureReason(error)]}
    action={<RetryButton isRetrying={isRetrying} onRetry={onRetry} />}
    className="p-0"
  />
);
