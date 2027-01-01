import { useLayoutEffect, useRef } from "react";

const hasLostFocus = () => document.activeElement === document.body;

let shownButton: HTMLButtonElement | null = null;
let hadFocusAtRemoval = false;

/** 메뉴가 사라지는 사이 껍데기가 새로 그려지거나 사용자가 초점을 옮길 수 있다. */
export const focusMenuButton = () => {
  if (hasLostFocus()) shownButton?.focus();
};

/** 프로젝트와 Harness를 오가면 껍데기가 새로 그려져 단추가 바뀐다. */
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
