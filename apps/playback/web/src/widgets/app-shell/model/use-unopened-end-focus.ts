import { useEffect, useEffectEvent, useRef } from "react";

import { hasLostFocus } from "@/shared/model/retry-focus";

import type { Unopened } from "./unopened";

interface UnopenedEndFocusOptions {
  /** 프로젝트를 열었으면 `undefined`다. */
  reason: Unopened["reason"] | undefined;
  onFocusLost: () => void;
}

/** 연 프로젝트가 없는 본문에서 누른 단추가 그 본문과 함께 사라졌을 때만 초점을 옮긴다. */
export const useUnopenedEndFocus = ({
  reason,
  onFocusLost,
}: UnopenedEndFocusOptions) => {
  const shownRef = useRef(reason);

  const moveFocus = useEffectEvent(onFocusLost);

  useEffect(() => {
    const ended = shownRef.current;
    shownRef.current = reason;
    if (ended === undefined || ended === reason) return;

    if (hasLostFocus()) moveFocus();
  }, [reason]);
};
