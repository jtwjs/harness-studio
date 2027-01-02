import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { type ReactNode, type RefObject, useRef } from "react";

import { IconButton } from "@/shared/ui/icon-button";

const dialogStyle = cva(
  "flex max-h-full max-w-full flex-col rounded-xl border border-line-strong bg-surface-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in",
  {
    variants: {
      size: {
        regular: "w-110 gap-3 overflow-y-auto p-4",
        /** 높이가 늘 같고, 안에서 구르는 자리는 내용이 정한다. */
        wide: "h-120 w-160 overflow-hidden px-5 pt-4",
      },
    },
    defaultVariants: { size: "regular" },
  },
);

const titleStyle = cva("min-w-0 flex-1 text-ink", {
  variants: {
    size: {
      regular: "text-heading",
      wide: "text-title",
    },
  },
  defaultVariants: { size: "regular" },
});

interface DialogProps extends VariantProps<typeof dialogStyle> {
  title: string;
  closeLabel: string;
  /** 주지 않으면 첫 단추인 닫기에 초점을 둔다. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** 창을 연 단추가 그사이 없어졌으면 닫을 때 여기에 초점을 둔다. */
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  open: boolean;
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
}

export const Dialog = ({
  title,
  closeLabel,
  size,
  initialFocusRef,
  fallbackFocusRef,
  open,
  children,
  onOpenChange,
}: DialogProps) => {
  const openerRef = useRef<HTMLElement | null>(null);

  const moveFocusIn = (event: Event) => {
    const focused = document.activeElement;
    const content = event.currentTarget;
    const isInside = content instanceof Node && content.contains(focused);
    if (focused instanceof HTMLElement && !isInside) {
      openerRef.current = focused;
    }
    if (initialFocusRef?.current) {
      event.preventDefault();
      initialFocusRef.current.focus();
    }
  };

  // radix-ui는 자기 Trigger로 연 창만 초점을 돌려준다. 이 창은 부모가 연다.
  const returnFocus = (event: Event) => {
    event.preventDefault();
    const opener = openerRef.current;
    (opener?.isConnected ? opener : fallbackFocusRef?.current)?.focus();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-10 flex items-center justify-center bg-scrim p-4 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in">
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onOpenAutoFocus={moveFocusIn}
            onCloseAutoFocus={returnFocus}
            className={dialogStyle({ size })}
          >
            <div className="flex items-center gap-2">
              <DialogPrimitive.Title className={titleStyle({ size })}>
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
