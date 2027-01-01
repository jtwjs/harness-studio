import { useLayoutEffect, useRef } from "react";

const hasLostFocus = () => document.activeElement === document.body;

let shownButton: HTMLButtonElement | null = null;
let hadFocusAtRemoval = false;

/** 메뉴가 닫히는 사이 껍데기가 새로 그려져도 지금 보이는 단추로 간다. 그사이 옮긴 초점은 건드리지 않는다. */
export const focusMenuButton = () => {
  if (hasLostFocus()) shownButton?.focus();
};

/** 넓히는 단추에 단다. 껍데기가 새로 그려져 단추가 바뀌면 초점을 새 단추로 잇는다. */
export const useMenuButtonFocus = () => {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const button = buttonRef.current;
    shownButton = button;
    if (hadFocusAtRemoval) focusMenuButton();
    hadFocusAtRemoval = false;

    return () => {
      hadFocusAtRemoval = document.activeElement === button;
      if (shownButton === button) shownButton = null;
    };
  }, []);

  return buttonRef;
};
