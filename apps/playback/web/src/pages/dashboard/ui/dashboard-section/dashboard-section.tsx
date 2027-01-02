import { useSuspenseQuery } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";
import type { Ref } from "react";

import { dayQueries, formatClock } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { Button } from "@/shared/ui/button";
import { useRefetchNote } from "@/widgets/app-shell";

import { DashboardFrame } from "../dashboard-frame";
import { ProjectActivity } from "../project-activity";
import { ProjectCards } from "../project-cards";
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
      <ProjectActivity dashboard={query.data} />
      <ProjectCards
        projects={query.data.projects}
        period={query.data}
        isRetrying={isLoading}
        onRetry={onRetry}
      />
    </DashboardFrame>
  );
};

interface StaleBandProps {
  /** 보이는 값을 받은 때다. */
  receivedMs: number;
  retryRef: Ref<HTMLButtonElement>;
  onRetry: () => void;
}

const StaleBand = ({ receivedMs, retryRef, onRetry }: StaleBandProps) => (
  <div
    role="alert"
    className="flex items-center gap-1.5 rounded-xl border border-line bg-surface py-2 pr-2 pl-4"
  >
    <CircleAlert aria-hidden className="size-3.5 shrink-0 text-state-blocked" />
    <p className="min-w-0 flex-1 text-label font-medium text-ink-body">
      {`새 기록을 받지 못했어요. 지금 보이는 값은 ${formatClock(receivedMs)}에 받은 것이에요`}
    </p>
    <Button ref={retryRef} onClick={onRetry}>
      다시 시도
    </Button>
  </div>
);
