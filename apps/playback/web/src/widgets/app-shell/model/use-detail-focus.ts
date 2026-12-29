import { useEffect, useLayoutEffect, useRef } from "react";

interface UseDetailFocusOptions {
  detailId: string;
  isCovering: boolean;
}

export const useDetailFocus = ({
  detailId,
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
  }, [isCovering]);

  // 본문의 inert가 풀린 뒤라야 초점이 간다. useLayoutEffect의 정리는 그보다 이르다.
  useEffect(
    () => () => {
      if (document.activeElement === document.body) openerRef.current?.focus();
    },
    [],
  );

  return panelRef;
};
