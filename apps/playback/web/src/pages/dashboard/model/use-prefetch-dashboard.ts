import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { dayQueries } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";

interface PrefetchDashboardOptions {
  days: PeriodDays;
  day: string | undefined;
  /** 목록을 받았는데 추가한 프로젝트가 없다. */
  isNoneAdded: boolean;
}

/** 프로젝트 목록과 나란히 받는다. 추가한 프로젝트가 없으면 받은 것을 버린다. 두면 추가한 뒤에 빈 답이 먼저 보인다. */
export const usePrefetchDashboard = ({
  days,
  day,
  isNoneAdded,
}: PrefetchDashboardOptions) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (isNoneAdded) {
      queryClient.removeQueries({ queryKey: dayQueries.dashboards() });
      return;
    }

    const dashboard = dayQueries.dashboard(days, day);
    if (queryClient.getQueryState(dashboard.queryKey)) return;

    void queryClient.prefetchQuery(dashboard);
  }, [queryClient, days, day, isNoneAdded]);
};
