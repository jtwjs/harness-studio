import { useEffect, useEffectEvent } from "react";

import { FLOOR_ID } from "../lib/block-id.ts";

interface FloorFocusOptions {
  /** 이어짐 칸으로 연 날이다. */
  isAsked: boolean;
  /** 바닥이 그려졌다. */
  hasFloor: boolean;
  onFocus: () => void;
}

/** 누른 이어짐 칸은 앞의 날과 함께 사라져 초점을 잃는다. 새 날의 바닥으로 보낸다. */
export const useFloorFocus = ({
  isAsked,
  hasFloor,
  onFocus,
}: FloorFocusOptions) => {
  const finish = useEffectEvent(onFocus);

  useEffect(() => {
    if (!isAsked || !hasFloor) return;

    document.getElementById(FLOOR_ID)?.focus({ preventScroll: true });
    finish();
  }, [isAsked, hasFloor]);
};
