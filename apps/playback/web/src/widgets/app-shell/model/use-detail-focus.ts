import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

interface UseDetailFocusOptions {
  detailId: string;
  /** 본문에서 고른 것의 DOM id다. 없거나 그 자리에 없으면 연 것으로 돌아간다. */
  ownerId?: string;
  isCovering: boolean;
}

export const useDetailFocus = ({
  detailId,
  ownerId,
  isCovering,
}: UseDetailFocusOptions) => {
  const panelRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (
      focused instanceof HTMLElement &&
      focused !== document.body &&
      !panelRef.current?.contains(focused)
    ) {
      openerRef.current = focused;
    }
  }, [detailId]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (isCovering && !panel?.contains(document.activeElement)) {
      panel?.focus();
    }
  }, [detailId, isCovering]);

  const returnFocus = useEffectEvent(() => {
    if (document.activeElement !== document.body) return;

    const owner = ownerId ? document.getElementById(ownerId) : null;
    (owner ?? openerRef.current)?.focus();
  });

  // 본문의 inert가 풀린 뒤라야 초점이 간다. useLayoutEffect의 정리는 그보다 이르다.
  useEffect(
    () => () => {
      returnFocus();
    },
    [],
  );

  return panelRef;
};
