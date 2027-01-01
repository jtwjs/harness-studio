import { useQuery } from "@tanstack/react-query";

import { useLatestReadDay } from "@/entities/day";
import { type ListPeriod, ruleQueries } from "@/entities/rule";

import { findPickedRow, type PickedSearch } from "./picked-row";

interface ReceivedListOptions {
  period: ListPeriod;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
  search: PickedSearch;
}

/** 목록은 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useReceivedList = ({
  period,
  listedDay,
  search,
}: ReceivedListOptions) => {
  const { data, isPending } = useQuery({
    ...ruleQueries.list(period),
    enabled: false,
  });
  const today = useLatestReadDay({ measured: data?.measured, listedDay });

  /** 목록을 받지 못했거나 그 기간에 없는 줄이면 없다. */
  const selected = data && findPickedRow(data.rows, search);

  return { isPending, today, selected };
};
