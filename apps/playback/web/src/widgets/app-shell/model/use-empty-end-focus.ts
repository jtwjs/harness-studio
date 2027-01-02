import { useEffect, useEffectEvent, useRef } from "react";

import { hasLostFocus } from "@/shared/model/retry-focus";

import type { EmptyReason } from "./empty-reason";

interface EmptyEndFocusOptions {
  /** 프로젝트를 보이고 있으면 `undefined`다. */
  emptyReason: EmptyReason | undefined;
  onFocusLost: () => void;
}

/** 프로젝트가 없는 본문에서 누른 단추가 그 본문과 함께 사라졌을 때만 초점을 옮긴다. */
export const useEmptyEndFocus = ({
  emptyReason,
  onFocusLost,
}: EmptyEndFocusOptions) => {
  const shownRef = useRef(emptyReason);

  const moveFocus = useEffectEvent(onFocusLost);

  useEffect(() => {
    const ended = shownRef.current;
    shownRef.current = emptyReason;
    if (ended === undefined || ended === emptyReason) return;

    if (hasLostFocus()) moveFocus();
  }, [emptyReason]);
};
