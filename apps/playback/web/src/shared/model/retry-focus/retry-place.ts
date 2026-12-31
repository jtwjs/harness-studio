import { createContext, type RefCallback, use } from "react";

interface RetryPlace {
  hold: RefCallback<HTMLElement>;
  focus: () => void;
}

export const createRetryPlace = (): RetryPlace => {
  let held: HTMLElement | null = null;

  return {
    hold: (element) => {
      held = element;
    },
    focus: () => held?.focus({ preventScroll: true }),
  };
};

export const RetryPlaceContext = createContext<RetryPlace | null>(null);

/** 가까운 경계에서 다시 시도해 받은 뒤 초점이 갈 요소에 단다. 그 요소에 `tabIndex={-1}`도 준다. */
export const useRetryPlace = (): RefCallback<HTMLElement> | undefined =>
  use(RetryPlaceContext)?.hold;

/** `useRetryPlace`를 단 요소로 초점을 보내는 함수다. */
export const useFocusRetryPlace = (): (() => void) | undefined =>
  use(RetryPlaceContext)?.focus;
