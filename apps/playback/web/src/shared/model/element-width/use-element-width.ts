import { useCallback, useState } from "react";

/** `width`는 재기 전이거나 폭이 없으면 `null`이다. */
export const useElementWidth = () => {
  const [width, setWidth] = useState<number | null>(null);

  const measure = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry?.contentRect.width || null),
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return { width, measure };
};
