import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label"> {
  label: string;
}

export const IconButton = ({ label, className, ...props }: IconButtonProps) => (
  <button
    type="button"
    {...props}
    aria-label={label}
    className={cn(
      "inline-flex size-7 shrink-0 disabled-look cursor-pointer items-center justify-center rounded-lg border border-line-strong text-ink-body transition-colors enabled:hover:bg-surface-raised [&>svg]:size-4 [&>svg]:stroke-[1.5]",
      className,
    )}
  />
);
