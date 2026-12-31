import { useEffect, useEffectEvent, useRef } from "react";

import { hasLostFocus } from "./lost-focus.ts";

interface RetryNoteFocusOptions {
  isFetching: boolean;
  /** 받아서 알림이 사라졌을 때 초점을 보낸다. */
  onReceivedFocus: () => void;
}

/** 경계를 거치지 않는 알림의 「다시 시도」다. 누른 단추가 사라져 초점을 잃었을 때만 옮기고, 또 실패하면 새 단추로 보낸다. */
export const useRetryNoteFocus = ({
  isFetching,
  onReceivedFocus,
}: RetryNoteFocusOptions) => {
  const isRetryingRef = useRef(false);
  const retryRef = useRef<HTMLButtonElement>(null);

  const settle = useEffectEvent(() => {
    if (!isRetryingRef.current) return;

    isRetryingRef.current = false;
    if (!hasLostFocus()) return;

    if (retryRef.current) retryRef.current.focus({ preventScroll: true });
    else onReceivedFocus();
  });

  useEffect(() => {
    if (!isFetching) settle();
  }, [isFetching]);

  return {
    retryRef,
    expectRetry: () => {
      isRetryingRef.current = true;
    },
  };
};
