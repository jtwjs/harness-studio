import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

export const Kbd = ({ className, ...props }: ComponentProps<"kbd">) => (
  <kbd
    {...props}
    className={cn(
      "inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line-strong bg-surface-overlay px-1 font-mono text-value-small text-ink-body",
      className,
    )}
  />
);
