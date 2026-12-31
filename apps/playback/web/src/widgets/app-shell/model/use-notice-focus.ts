import { useEffect, useEffectEvent, useRef } from "react";

/** 알림을 닫으면 남은 알림의 첫 단추로, 없으면 본문으로 초점을 보낸다. `closableIds`는 닫을 수 있는 알림을 이은 글이다. */
export const useNoticeFocus = (closableIds: string) => {
  const isClosingRef = useRef(false);
  const bandRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  const focusLeft = () => {
    const left = bandRef.current?.querySelector("button");
    (left ?? mainRef.current)?.focus();
  };
  const finishClose = useEffectEvent(focusLeft);

  useEffect(() => {
    if (!isClosingRef.current) return;

    isClosingRef.current = false;
    finishClose();
  }, [closableIds]);

  return {
    bandRef,
    mainRef,
    /** 알림이 사라진 뒤의 자리로 초점을 보낸다. */
    focusLeft,
    expectClose: () => {
      isClosingRef.current = true;
    },
  };
};
