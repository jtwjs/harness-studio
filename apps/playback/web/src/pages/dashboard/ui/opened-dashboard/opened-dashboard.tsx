import type { ComponentProps } from "react";

import { dayQueries, useChangeEvents } from "@/entities/day";
import { useRefreshStatus } from "@/entities/rule";
import { AsyncBoundary } from "@/shared/ui/async-boundary";

import { DashboardFailure } from "../dashboard-failure";
import { DashboardFrame } from "../dashboard-frame";
import { DashboardSection } from "../dashboard-section";

export const OpenedDashboard = (
  section: ComponentProps<typeof DashboardSection>,
) => {
  const { days, searchedDay } = section;
  const refreshStatus = useRefreshStatus();
  useChangeEvents({
    project: null,
    queryKey: dayQueries.dashboards(),
    onListChanged: refreshStatus,
  });

  return (
    <AsyncBoundary
      key={`${days} ${searchedDay}`}
      pendingFallback={<DashboardFrame isLoading />}
      rejectedFallback={({ error, reset, isRetrying }) => (
        <DashboardFailure
          error={error}
          isRetrying={isRetrying}
          onRetry={reset}
        />
      )}
    >
      <DashboardSection {...section} />
    </AsyncBoundary>
  );
};
