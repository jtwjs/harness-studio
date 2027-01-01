import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";

import { DEFAULT_DAYS, type DevicesSearch } from "./devices-search";

interface FirstListOptions {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  search: DevicesSearch;
}

/** 연 날은 프로젝트의 목록이 와야 안다. 그것을 기다렸다 부르면 표가 늦게 뜬다. */
export const useFirstList = ({
  project,
  search: { days = DEFAULT_DAYS, day },
}: FirstListOptions) => {
  const { data: projects } = useQuery({
    ...dayQueries.projects(),
    enabled: false,
  });
  useQuery({
    ...ruleQueries.firstList({ days, lastDay: day ?? null, project }),
    enabled: projects === undefined,
    notifyOnChangeProps: [],
  });
};
