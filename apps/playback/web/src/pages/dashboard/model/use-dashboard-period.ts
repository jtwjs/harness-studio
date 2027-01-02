import { useQuery } from "@tanstack/react-query";

import { dayQueries, useLatestReadDay } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";

interface DashboardPeriodOptions {
  days: PeriodDays;
  /** 주소에 적힌 마지막 날이다. */
  searchedDay: string | undefined;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
}

/** 요약은 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useDashboardPeriod = ({
  days,
  searchedDay,
  listedDay,
  isRefreshing,
}: DashboardPeriodOptions) => {
  const { data, isFetching } = useQuery({
    ...dayQueries.dashboard(days, searchedDay),
    enabled: false,
  });
  const today = useLatestReadDay({ measured: data?.measured, listedDay });

  return {
    day: searchedDay ?? data?.lastDay ?? today,
    today,
    isRefetching: isFetching && !isRefreshing && data !== undefined,
  };
};
