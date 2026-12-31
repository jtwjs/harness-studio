import type { UseSuspenseQueryResult } from "@tanstack/react-query";

import {
  useFocusRetryPlace,
  useRetryNoteFocus,
} from "@/shared/model/retry-focus";

interface RefetchNoteOptions {
  query: Pick<
    UseSuspenseQueryResult,
    "dataUpdatedAt" | "isError" | "isFetching" | "refetch"
  >;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
}

/** 값은 `RefetchNote`에 넘긴다. 알림을 그리는 자리가 바뀌어도 초점을 되돌리게 본문이 부른다. */
export const useRefetchNote = ({
  query: { dataUpdatedAt, isError, isFetching, refetch },
  isRefreshing,
}: RefetchNoteOptions) => {
  const focusReceived = useFocusRetryPlace();
  const { retryRef, expectRetry } = useRetryNoteFocus({
    isFetching,
    onReceivedFocus: () => focusReceived?.(),
  });
  const isLoading = isFetching && !isRefreshing;

  return {
    isLoading,
    staleMs: isError && !isLoading ? dataUpdatedAt : null,
    retryRef,
    onRetry: () => {
      expectRetry();
      void refetch();
    },
  };
};
