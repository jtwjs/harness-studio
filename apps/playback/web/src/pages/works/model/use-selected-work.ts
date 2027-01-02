import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import type { PeriodDays, PeriodResponse, PeriodWork } from "@/shared/api";

interface SelectedWorkOptions {
  project: string;
  days: PeriodDays;
  /** 기간의 마지막 날이다. 아직 모르면 `undefined`다. */
  day: string | undefined;
  /** 주소에 고른 작업이 없으면 `undefined`다. */
  work: string | undefined;
}

/** 기간을 받지 못했거나 그 기간에 없는 작업이면 `null`이다. 기간은 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useSelectedWork = ({
  project,
  days,
  day,
  work: key,
}: SelectedWorkOptions): {
  period: PeriodResponse;
  work: PeriodWork;
} | null => {
  const { data } = useQuery({
    ...dayQueries.period(project, days, day ?? ""),
    enabled: false,
  });
  const work = data?.works.find((own) => own.key === key);

  return data && work ? { period: data, work } : null;
};
