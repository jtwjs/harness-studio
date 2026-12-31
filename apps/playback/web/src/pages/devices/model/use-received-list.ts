import { useQuery } from "@tanstack/react-query";

import { useLatestReadDay } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { PeriodDays } from "@/shared/api";

import { hookKeyOf } from "./hook-key";

interface ReceivedListOptions {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
  /** 주소에 고른 훅이 없으면 `undefined`다. */
  hook: string | undefined;
}

/** 목록은 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useReceivedList = ({
  project,
  days,
  day,
  listedDay,
  hook,
}: ReceivedListOptions) => {
  const { data, isPending } = useQuery({
    ...ruleQueries.list({ days, lastDay: day, project }),
    enabled: false,
  });
  const today = useLatestReadDay({ measured: data?.measured, listedDay });

  /** 목록을 받지 못했거나 그 기간에 없는 훅이면 없다. */
  const selected =
    hook === undefined
      ? undefined
      : data?.rows.find((row) => hookKeyOf(row) === hook);

  return { isPending, today, selected };
};
