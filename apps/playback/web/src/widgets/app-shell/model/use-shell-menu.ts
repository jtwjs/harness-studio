import { useRef, useState } from "react";

import { useSideMenu } from "@/shared/model/side-menu";
import { useIsWideWindow } from "@/shared/model/wide-window";

import { focusMenuButton } from "./use-menu-button-focus";

/** 넓은 창에서는 본문을 밀고, 좁은 창에서는 본문을 덮는다. 덮어 연 상태는 저장하지 않는다. */
export const useShellMenu = () => {
  const afterCloseRef = useRef<(() => void) | null>(null);
  const [isOpened, setIsOpened] = useState(false);
  const isWide = useIsWideWindow();
  const { isWidened, toggle } = useSideMenu();

  if (isWide && isOpened) setIsOpened(false);

  const open = () => {
    afterCloseRef.current = null;
    setIsOpened(true);
  };

  return {
    isWidened: isWide && isWidened,
    isCovering: !isWide && isOpened,
    /** 머리 줄의 단추와 `m`이 부른다. */
    press: isWide ? toggle : open,
    close: () => setIsOpened(false),
    /** 초점이 넓히는 단추로 간 뒤에 부른다. 그래야 그때 연 창이 닫힐 때 초점이 단추로 돌아온다. */
    closeThen: (next: () => void) => {
      afterCloseRef.current = next;
      setIsOpened(false);
    },
    /** 덮는 메뉴가 사라진 뒤에 부른다. */
    onClosed: () => {
      focusMenuButton();
      afterCloseRef.current?.();
      afterCloseRef.current = null;
    },
  };
};
