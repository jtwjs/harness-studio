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
  const pressedRef = useRef<Element | null>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  const focusReceived = useEffectEvent(onReceivedFocus);

  // 답이 빠르면 받는 중인 렌더가 없다. isFetching이 바뀌는 때를 기다리지 않고 렌더마다 본다.
  useEffect(() => {
    if (!isRetryingRef.current) return;

    const retry = retryRef.current;
    if (hasLostFocus()) {
      if (isFetching) return;

      if (retry) retry.focus({ preventScroll: true });
      else focusReceived();
    } else if (document.activeElement === pressedRef.current) return;

    isRetryingRef.current = false;
  });

  return {
    retryRef,
    expectRetry: () => {
      isRetryingRef.current = true;
      pressedRef.current = document.activeElement;
    },
  };
};
