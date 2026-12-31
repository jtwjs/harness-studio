import {
  type Ref,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
} from "react";

/** Radix의 트리거가 자식에게 주는 것이다. Radix는 두 이벤트에 같이 있는 값만 읽어, 브라우저의 이벤트를 그대로 준다. */
export interface LentProps {
  ref?: Ref<HTMLElement>;
  "aria-describedby"?: string;
  onPointerMove?: (event: PointerEvent) => void;
  onPointerLeave?: (event: PointerEvent) => void;
  onPointerDown?: (event: PointerEvent) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onClick?: (event: MouseEvent) => void;
}

/** 다른 곳이 그린 요소에 트리거의 것을 단다. 그 요소를 그린 곳은 다시 그리지 않는다. */
export const useLentElement = (
  element: HTMLElement,
  {
    ref,
    "aria-describedby": describedBy,
    onPointerMove,
    onPointerLeave,
    onPointerDown,
    onFocus,
    onBlur,
    onClick,
  }: LentProps,
) => {
  useImperativeHandle(ref, () => element, [element]);

  const movePointer = useEffectEvent((event: PointerEvent) =>
    onPointerMove?.(event),
  );
  const leavePointer = useEffectEvent((event: PointerEvent) =>
    onPointerLeave?.(event),
  );
  const pressPointer = useEffectEvent((event: PointerEvent) =>
    onPointerDown?.(event),
  );
  const focus = useEffectEvent((event: FocusEvent) => onFocus?.(event));
  const blur = useEffectEvent((event: FocusEvent) => onBlur?.(event));
  const click = useEffectEvent((event: MouseEvent) => onClick?.(event));

  useLayoutEffect(() => {
    const listening = new AbortController();
    const { signal } = listening;
    element.addEventListener("pointermove", (event) => movePointer(event), {
      signal,
    });
    element.addEventListener("pointerleave", (event) => leavePointer(event), {
      signal,
    });
    element.addEventListener("pointerdown", (event) => pressPointer(event), {
      signal,
    });
    // focus는 focusin보다 먼저 와서, focusin에 단 듣기가 놓친다.
    element.addEventListener("focusin", (event) => focus(event), { signal });
    element.addEventListener("focusout", (event) => blur(event), { signal });
    element.addEventListener("click", (event) => click(event), { signal });

    return () => listening.abort();
  }, [element]);

  useLayoutEffect(() => {
    if (describedBy === undefined) return;

    element.setAttribute("aria-describedby", describedBy);

    return () => element.removeAttribute("aria-describedby");
  }, [element, describedBy]);
};
