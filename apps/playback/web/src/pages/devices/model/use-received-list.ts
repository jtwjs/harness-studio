import { useQuery } from "@tanstack/react-query";

import { ruleQueries } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";

import { findPickedRow, type PickedSearch } from "./picked-row";

interface ReceivedListOptions {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  days: PeriodDays;
  /** 기간의 마지막 날이다. 아직 모르면 `undefined`다. */
  day: string | undefined;
  search: PickedSearch;
}

/** 목록은 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useReceivedList = ({
  project,
  days,
  day,
  search,
}: ReceivedListOptions) => {
  const { data, isPending } = useQuery({
    ...ruleQueries.list({ days, lastDay: day ?? "", project }),
    enabled: false,
  });

  /** 목록을 받지 못했거나 그 기간에 없는 줄이면 없다. */
  const selected = data && findPickedRow(data.rows, search);

  return { isPending, selected };
};
