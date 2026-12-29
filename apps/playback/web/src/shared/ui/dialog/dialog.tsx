import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { type ReactNode, useRef } from "react";

import { IconButton } from "@/shared/ui/icon-button";

interface DialogProps {
  title: string;
  closeLabel: string;
  open: boolean;
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
}

export const Dialog = ({
  title,
  closeLabel,
  open,
  children,
  onOpenChange,
}: DialogProps) => {
  const openerRef = useRef<HTMLElement | null>(null);

  const rememberOpener = (event: Event) => {
    const focused = document.activeElement;
    const content = event.currentTarget;
    const isInside = content instanceof Node && content.contains(focused);
    if (focused instanceof HTMLElement && !isInside) {
      openerRef.current = focused;
    }
  };

  // radix-ui는 자기 Trigger로 연 창만 초점을 돌려준다. 이 창은 부모가 연다.
  const returnFocus = (event: Event) => {
    event.preventDefault();
    openerRef.current?.focus();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-10 flex items-center justify-center bg-scrim p-4 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in">
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onOpenAutoFocus={rememberOpener}
            onCloseAutoFocus={returnFocus}
            className="flex max-h-full w-110 max-w-full flex-col gap-3 overflow-y-auto rounded-xl border border-line-strong bg-surface-overlay p-4 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
          >
            <div className="flex items-center gap-2">
              <DialogPrimitive.Title className="min-w-0 flex-1 text-heading text-ink">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <IconButton label={closeLabel}>
                  <X />
                </IconButton>
              </DialogPrimitive.Close>
            </div>
            {children}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
