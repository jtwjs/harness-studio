import { useQuery } from "@tanstack/react-query";

import { type ListPeriod, ruleQueries } from "@/entities/rule";

import { DEFAULT_DAYS, type DevicesSearch } from "./devices-search";

interface ListPeriodOptions {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  search: DevicesSearch;
  /** 화면이 연 날이다. */
  day: string;
}

/** 프로젝트의 목록이 없어도 아는 기간이다. */
export const addressPeriodOf = (
  project: string | null,
  { days = DEFAULT_DAYS, day }: DevicesSearch,
): ListPeriod => ({ days, lastDay: day ?? null, project });

/** 장치의 목록을 부를 기간이다. 서버가 고른 날이 화면이 연 날과 다르면 화면이 연 날로 부른다. */
export const useListPeriod = ({
  project,
  search,
  day,
}: ListPeriodOptions): ListPeriod => {
  const period = addressPeriodOf(project, search);
  const { data } = useQuery({ ...ruleQueries.list(period), enabled: false });

  return data === undefined || data.lastDay === day
    ? period
    : { ...period, lastDay: day };
};
