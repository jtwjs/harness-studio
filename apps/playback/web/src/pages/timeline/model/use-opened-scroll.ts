import { useEffect, useEffectEvent, useRef } from "react";

import { ROW_Y } from "../lib/lane-stack.ts";

interface OpenedScrollOptions {
  /** 바뀌면 다시 굴린다. */
  workKey: string | null;
  /** 보일 줄의 자리다. 보일 것이 없으면 `null`이다. */
  topY: number | null;
  /** 고른 행동이다. 바뀌면 그 줄이 화면 밖일 때만 굴린다. */
  selected: { call: string; topY: number } | undefined;
}

export const useOpenedScroll = ({
  workKey,
  topY,
  selected,
}: OpenedScrollOptions) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const reveal = (rowTopY: number, marginY: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const { scrollTop, clientHeight } = scroller;
    const isShown =
      rowTopY - marginY >= scrollTop &&
      rowTopY + marginY <= scrollTop + clientHeight;
    if (!isShown) scroller.scrollTop = rowTopY - clientHeight / 2;
  };
  const revealOpened = useEffectEvent(() => {
    if (topY !== null) reveal(topY, ROW_Y);
  });
  const revealSelected = useEffectEvent(() => {
    if (selected) reveal(selected.topY, 0);
  });

  useEffect(() => {
    revealOpened();
  }, [workKey]);

  useEffect(() => {
    revealSelected();
  }, [selected?.call]);

  return scrollerRef;
};
