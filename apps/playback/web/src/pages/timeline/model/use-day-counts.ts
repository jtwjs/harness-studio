import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

import { dayQueries } from "@/entities/day";
import { useRetryFocus } from "@/shared/model/retry-focus";

interface DayCountsOptions {
  project: string;
  /** 띠에 보이는 마지막 날이다. */
  lastDay: string;
}

/** `boundaryRef`는 「다시 시도」를 감싼 `Fragment`에 단다. */
export const useDayCounts = ({ project, lastDay }: DayCountsOptions) => {
  const { boundaryRef, expectRetry, settleReceived, settleRejected } =
    useRetryFocus();
  // Suspense로 기다리지 않는다. 하루의 경계와 같이 기다리면 React가 답이 올 때까지 둘을 번갈아 끝없이 다시 그린다.
  const { data, errorUpdateCount, isFetchedAfterMount, isFetching, refetch } =
    useQuery(dayQueries.activity(project, lastDay));
  const isReceived = data !== undefined;

  const settle = useEffectEvent(() => {
    if (isReceived) settleReceived();
    else settleRejected();
  });

  useEffect(() => {
    settle();
  }, [isReceived, errorUpdateCount]);

  return {
    counts: data?.days,
    /** 다시 시도하는 동안 `isError`는 꺼지지만 이 값은 남는다. */
    hasFailed: !isReceived && isFetchedAfterMount,
    isRetrying: isFetching,
    boundaryRef,
    retry: () => {
      expectRetry();
      void refetch();
    },
  };
};
