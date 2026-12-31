import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

export const LinkButton = ({
  className,
  ...props
}: ComponentProps<"button">) => (
  <button
    type="button"
    {...props}
    className={cn(
      "inline-flex h-6 min-w-6 disabled-look cursor-pointer items-center justify-center rounded-lg px-1 text-label whitespace-nowrap text-ink underline decoration-1 enabled:not-aria-disabled:hover:decoration-2",
      className,
    )}
  />
);
