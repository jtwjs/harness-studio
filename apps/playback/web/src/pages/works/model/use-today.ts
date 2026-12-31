import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayQueries, latestReadDay } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";

interface TodayOptions {
  project: string;
  days: PeriodDays;
  /** 연 기간의 마지막 날이다. */
  day: string;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/** 기간은 본문이 받고, 여기서는 받은 것을 읽기만 한다. 다른 것을 받는 동안에도 앞날로 돌아가지 않는다. */
export const useToday = ({
  project,
  days,
  day,
  listedDay,
}: TodayOptions): string => {
  const [latestDay, setLatestDay] = useState(listedDay);
  const { data } = useQuery({
    ...dayQueries.period(project, days, day),
    enabled: false,
  });

  const today = latestReadDay({
    measured: data?.measured,
    listedDay,
    latestDay,
  });
  if (today !== latestDay) setLatestDay(today);

  return today;
};
