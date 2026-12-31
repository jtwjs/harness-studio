import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

interface RowButtonProps extends Omit<
  ComponentProps<"button">,
  "title" | "aria-current"
> {
  children: string;
  isSelected?: boolean;
}

export const RowButton = ({
  children,
  isSelected = false,
  className,
  ...props
}: RowButtonProps) => (
  <button
    type="button"
    {...props}
    title={children}
    aria-current={isSelected || undefined}
    className={cn(
      "block h-7 w-full cursor-pointer truncate rounded-md text-left font-mono text-value text-ink focus-inset",
      className,
    )}
  >
    {children}
  </button>
);
