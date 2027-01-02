import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { ReactElement, ReactNode } from "react";

interface TooltipProps {
  content: ReactNode;
  side: "top" | "right" | "bottom" | "left";
  /** 주지 않으면 올리거나 초점을 둘 때 연다. */
  open?: boolean;
  /** 올리거나 초점을 둘 것 하나다. `ref`와 이벤트를 받아야 한다. */
  children: ReactElement;
  onOpenChange?: (open: boolean) => void;
}

export const Tooltip = ({
  content,
  side,
  open,
  children,
  onOpenChange,
}: TooltipProps) => (
  <TooltipPrimitive.Provider delayDuration={200}>
    <TooltipPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={8}
          collisionPadding={8}
          className="z-10 animate-fade-in rounded-xl border border-line-strong bg-surface-overlay px-3 py-2 text-label text-ink-mute data-[state=closed]:animate-fade-out"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  </TooltipPrimitive.Provider>
);
