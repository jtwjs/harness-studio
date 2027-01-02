import type { ComponentProps } from "react";

import { dayQueries, useChangeEvents } from "@/entities/day";
import { useRefreshStatus } from "@/entities/rule";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";
import { failureReason } from "@/widgets/app-shell";

import { WorksFrame } from "../works-frame";
import { WorksSection } from "../works-section";

type OpenedWorksProps = Omit<
  ComponentProps<typeof WorksSection>,
  "isRefreshing"
>;

export const OpenedWorks = (section: OpenedWorksProps) => {
  const { project, days, day } = section;
  const refreshStatus = useRefreshStatus();
  const { isRefreshing } = useChangeEvents({
    project: project.key,
    queryKey: dayQueries.project(project.key),
    onListChanged: refreshStatus,
  });

  return (
    <AsyncBoundary
      key={`${project.key} ${days} ${day}`}
      pendingFallback={<WorksFrame loadingDays={days} />}
      rejectedFallback={({ error, reset, isRetrying }) => (
        <Message
          place="page"
          title="작업의 목록을 받지 못했다"
          lines={[failureReason(error)]}
          action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
        />
      )}
    >
      <WorksSection {...section} isRefreshing={isRefreshing} />
    </AsyncBoundary>
  );
};
