import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { Skeleton } from "@/shared/ui/skeleton";

import { failureReason } from "../../model/failure-reason";
import { RetryNote } from "../retry-note";

interface ReceivedSourceProps<Source> {
  query: UseQueryResult<Source>;
  children: (source: Source) => ReactNode;
}

/** 담아 두지 않는 원문은 `useQuery`로 받아 `AsyncBoundary`를 쓰지 못한다. 받는 중과 실패를 여기서 보인다. */
export const ReceivedSource = <Source,>({
  query: { data, error, isPending, refetch },
  children,
}: ReceivedSourceProps<Source>) => {
  if (isPending) return <Skeleton width={200} />;
  if (!data) {
    return (
      <RetryNote
        title="원문을 받지 못했다"
        reason={error ? failureReason(error) : undefined}
        onRetry={() => void refetch()}
      />
    );
  }

  return children(data);
};
