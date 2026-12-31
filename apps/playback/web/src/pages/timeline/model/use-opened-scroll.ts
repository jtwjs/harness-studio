import { useEffect, useEffectEvent, useRef } from "react";

import { BLOCK_Y, ROW_Y } from "../lib/lane-stack.ts";

/** 네모의 밖으로 나온 초점 테의 폭이다. */
const RING_Y = 4;

interface OpenedScrollOptions {
  /** 바뀌면 다시 굴린다. */
  workKey: string | null;
  /** 보일 줄의 자리다. 보일 것이 없으면 `null`이다. */
  topY: number | null;
  /** 고르거나 화살표로 간 행동이다. 바뀌면 그 줄이 화면 밖일 때만 굴린다. */
  held: { call: string; topY: number } | undefined;
}

export const useOpenedScroll = ({
  workKey,
  topY,
  held,
}: OpenedScrollOptions) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const reveal = (rowTopY: number, aboveY: number, belowY: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const { scrollTop, clientHeight } = scroller;
    const isShown =
      rowTopY - aboveY >= scrollTop &&
      rowTopY + belowY <= scrollTop + clientHeight;
    if (!isShown) scroller.scrollTop = rowTopY - clientHeight / 2;
  };
  const revealOpened = useEffectEvent(() => {
    if (topY !== null) reveal(topY, ROW_Y, ROW_Y);
  });
  const revealHeld = useEffectEvent(() => {
    if (held) reveal(held.topY, RING_Y, BLOCK_Y + RING_Y);
  });

  useEffect(() => {
    revealOpened();
  }, [workKey]);

  useEffect(() => {
    revealHeld();
  }, [held?.call]);

  return scrollerRef;
};
