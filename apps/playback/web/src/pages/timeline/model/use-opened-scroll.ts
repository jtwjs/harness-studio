import { useEffect, useEffectEvent, useRef } from "react";

import { ROW_Y } from "../lib/lane-stack.ts";

interface OpenedScrollOptions {
  /** 바뀌면 다시 굴린다. */
  workKey: string | null;
  /** 보일 줄의 자리다. 보일 것이 없으면 `null`이다. */
  topY: number | null;
}

export const useOpenedScroll = ({ workKey, topY }: OpenedScrollOptions) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const reveal = useEffectEvent(() => {
    const scroller = scrollerRef.current;
    if (!scroller || topY === null) return;

    const { scrollTop, clientHeight } = scroller;
    const isShown =
      topY - ROW_Y >= scrollTop && topY + ROW_Y <= scrollTop + clientHeight;
    if (!isShown) scroller.scrollTop = topY - clientHeight / 2;
  });

  useEffect(() => {
    reveal();
  }, [workKey]);

  return scrollerRef;
};
