import { Dialog as DialogPrimitive } from "radix-ui";
import type { KeyboardEvent, ReactNode } from "react";

import { isLetterKeyPress } from "@/shared/model/letter-keys";

import { SideMenuButton } from "../side-menu-button";

interface CoveringMenuProps {
  open: boolean;
  /** 넓힌 메뉴다. */
  children: ReactNode;
  onClose: () => void;
  /** 다 사라진 뒤에 부른다. */
  onClosed: () => void;
}

export const CoveringMenu = ({
  open,
  children,
  onClose,
  onClosed,
}: CoveringMenuProps) => {
  // radix-ui에서는 풍선이 떠 있으면 첫 Esc가 풍선만 닫는다.
  const closeByKey = (event: KeyboardEvent) => {
    const isMenuKey =
      event.code === "KeyM" &&
      !event.repeat &&
      isLetterKeyPress(event.nativeEvent);
    if (!open || !(isMenuKey || event.key === "Escape")) return;

    event.preventDefault();
    onClose();
  };

  const settleClose = (event: Event) => {
    event.preventDefault();
    onClosed();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onClose}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-10 bg-scrim data-[state=closed]:pointer-events-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in">
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onKeyDown={closeByKey}
            onCloseAutoFocus={settleClose}
            className="relative flex h-full w-52 outline-none after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-line-strong data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
          >
            <DialogPrimitive.Title className="sr-only">
              메뉴
            </DialogPrimitive.Title>
            <div className="absolute top-2.75 left-full pl-2.5">
              <SideMenuButton isWidened isFloating onPress={onClose} />
            </div>
            {children}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
