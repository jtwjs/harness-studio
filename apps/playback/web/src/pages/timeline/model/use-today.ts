import { useQuery } from "@tanstack/react-query";

import { dayQueries, useLatestReadDay } from "@/entities/day";

interface TodayOptions {
  project: string;
  /** 연 날이다. */
  day: string;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/** 하루는 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useToday = ({ project, day, listedDay }: TodayOptions): string => {
  const { data } = useQuery({
    ...dayQueries.day(project, day),
    enabled: false,
  });

  return useLatestReadDay({ measured: data?.measured, listedDay });
};
