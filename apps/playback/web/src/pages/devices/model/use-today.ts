import { useQuery } from "@tanstack/react-query";

import { useLatestReadDay } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";

interface TodayOptions {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/** 목록은 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useToday = ({
  project,
  days,
  day,
  listedDay,
}: TodayOptions): string => {
  const { data } = useQuery({
    ...ruleQueries.list({ days, lastDay: day, project }),
    enabled: false,
  });

  return useLatestReadDay({ measured: data?.measured, listedDay });
};
