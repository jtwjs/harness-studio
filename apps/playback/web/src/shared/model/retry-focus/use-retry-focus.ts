import { type FragmentInstance, useRef, useState } from "react";

import { hasLostFocus } from "./lost-focus.ts";
import { createRetryPlace } from "./retry-place.ts";

/** 경계에서 누른 「다시 시도」가 사라지며 잃은 초점을 되돌린다. 그사이 다른 곳으로 옮긴 초점은 건드리지 않는다. */
export const useRetryFocus = () => {
  const isRetryingRef = useRef(false);
  const outerRef = useRef<HTMLElement | null>(null);
  const boundaryRef = useRef<FragmentInstance>(null);
  const [place] = useState(createRetryPlace);

  const settle = (moveFocus: () => void) => {
    if (!isRetryingRef.current) return;

    isRetryingRef.current = false;
    if (!hasLostFocus()) return;

    moveFocus();
    if (hasLostFocus()) outerRef.current?.focus({ preventScroll: true });
  };

  return {
    boundaryRef,
    place,
    expectRetry: () => {
      isRetryingRef.current = true;
      outerRef.current =
        document.activeElement?.parentElement?.closest<HTMLElement>(
          "[tabindex]",
        ) ?? null;
    },
    settleReceived: () => settle(place.focus),
    settleRejected: () =>
      settle(() => boundaryRef.current?.focusLast({ preventScroll: true })),
  };
};
