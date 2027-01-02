import { useSuspenseQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { useRefetchNote } from "@/widgets/app-shell";

import { DashboardFrame } from "../dashboard-frame";
import { ProjectCards } from "../project-cards";
import { StaleBand } from "../stale-band";
import { TotalsRow } from "../totals-row";

interface DashboardSectionProps {
  days: PeriodDays;
  /** 주소에 적힌 마지막 날이다. */
  searchedDay: string | undefined;
}

export const DashboardSection = ({
  days,
  searchedDay,
}: DashboardSectionProps) => {
  const query = useSuspenseQuery(dayQueries.dashboard(days, searchedDay));
  const { isLoading, staleMs, retryRef, onRetry } = useRefetchNote({
    query,
    isRefreshing: false,
  });

  return (
    <DashboardFrame>
      {staleMs !== null && (
        <StaleBand receivedMs={staleMs} retryRef={retryRef} onRetry={onRetry} />
      )}
      <TotalsRow dashboard={query.data} />
      <ProjectCards
        projects={query.data.projects}
        days={days}
        isRetrying={isLoading}
        onRetry={onRetry}
      />
    </DashboardFrame>
  );
};
