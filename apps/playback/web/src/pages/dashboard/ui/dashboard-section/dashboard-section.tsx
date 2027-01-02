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
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
}

export const DashboardSection = ({
  days,
  searchedDay,
  isRefreshing,
}: DashboardSectionProps) => {
  const query = useSuspenseQuery(dayQueries.dashboard(days, searchedDay));
  const { isLoading, staleMs, retryRef, onRetry } = useRefetchNote({
    query,
    isRefreshing,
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
