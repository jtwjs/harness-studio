import type { ComponentProps } from "react";

import { dayQueries, useChangeEvents } from "@/entities/day";
import { useRefreshStatus } from "@/entities/rule";
import { AsyncBoundary } from "@/shared/ui/async-boundary";

import { useReportRefreshing } from "../../model/use-report-refreshing";
import { DashboardFailure } from "../dashboard-failure";
import { DashboardFrame } from "../dashboard-frame";
import { DashboardSection } from "../dashboard-section";

interface OpenedDashboardProps
  extends
    Omit<ComponentProps<typeof DashboardSection>, "isRefreshing">,
    Pick<Parameters<typeof useReportRefreshing>[0], "onRefreshingChange"> {}

export const OpenedDashboard = ({
  onRefreshingChange,
  ...section
}: OpenedDashboardProps) => {
  const { days, searchedDay } = section;
  const refreshStatus = useRefreshStatus();
  const { isRefreshing } = useChangeEvents({
    project: null,
    queryKey: dayQueries.dashboards(),
    onListChanged: refreshStatus,
  });
  useReportRefreshing({ isRefreshing, onRefreshingChange });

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
      <DashboardSection {...section} isRefreshing={isRefreshing} />
    </AsyncBoundary>
  );
};
