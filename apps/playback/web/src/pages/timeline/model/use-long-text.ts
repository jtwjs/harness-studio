import { useCallback, useState } from "react";

import type { Piece } from "@/entities/rule";

import { FOLDED_LINES } from "../config/timeline.ts";
import { guessLong } from "./source-words.ts";

/** 접은 줄 수를 넘는 글인지다. 화면을 재기 전에는 글자의 수로 어림한다. */
export const useLongText = (piece: Piece) => {
  const [measured, setMeasured] = useState<boolean | null>(null);

  const measure = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    const count = () => {
      const lineY = Number.parseFloat(getComputedStyle(element).lineHeight);
      if (!lineY || element.clientHeight === 0) return;

      // 접혀 있어도 scrollHeight는 글 전체의 높이다.
      setMeasured(Math.round(element.scrollHeight / lineY) > FOLDED_LINES);
    };
    const observer = new ResizeObserver(count);
    observer.observe(element);
    // 접힌 글은 글꼴이 늦게 와서 줄 수가 바뀌어도 크기가 그대로라 위의 관찰이 모른다.
    const fonts = "fonts" in document ? document.fonts : null;
    fonts?.addEventListener("loadingdone", count);

    return () => {
      observer.disconnect();
      fonts?.removeEventListener("loadingdone", count);
    };
  }, []);

  return { isLong: measured ?? guessLong(piece), measure };
};
