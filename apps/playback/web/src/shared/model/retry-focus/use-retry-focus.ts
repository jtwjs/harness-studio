import {
  createContext,
  type FragmentInstance,
  type RefCallback,
  use,
  useCallback,
  useRef,
} from "react";

export const RetryPlaceContext = createContext<
  RefCallback<HTMLElement> | undefined
>(undefined);

/** 가까운 경계에서 다시 시도해 받은 뒤 초점이 갈 요소에 단다. 그 요소에 `tabIndex={-1}`도 준다. */
export const useRetryPlace = (): RefCallback<HTMLElement> | undefined =>
  use(RetryPlaceContext);

const hasLostFocus = () => document.activeElement === document.body;

/** 누른 「다시 시도」가 사라지며 잃은 초점을 되돌린다. 그사이 다른 곳으로 옮긴 초점은 건드리지 않는다. */
export const useRetryFocus = () => {
  const isRetryingRef = useRef(false);
  const outerRef = useRef<HTMLElement | null>(null);
  const placeRef = useRef<HTMLElement | null>(null);
  const boundaryRef = useRef<FragmentInstance>(null);
  const holdPlace = useCallback((element: HTMLElement | null) => {
    placeRef.current = element;
  }, []);

  const settle = (moveFocus: () => void) => {
    if (!isRetryingRef.current) return;

    isRetryingRef.current = false;
    if (!hasLostFocus()) return;

    moveFocus();
    if (hasLostFocus()) outerRef.current?.focus({ preventScroll: true });
  };

  return {
    boundaryRef,
    holdPlace,
    expectRetry: () => {
      isRetryingRef.current = true;
      outerRef.current =
        document.activeElement?.parentElement?.closest<HTMLElement>(
          "[tabindex]",
        ) ?? null;
    },
    settleReceived: () =>
      settle(() => placeRef.current?.focus({ preventScroll: true })),
    settleRejected: () =>
      settle(() => boundaryRef.current?.focusLast({ preventScroll: true })),
  };
};
