import { Play } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

interface DisclosureProps extends ComponentProps<"button"> {
  "aria-expanded": boolean;
}

export const Disclosure = ({
  className,
  children,
  ...props
}: DisclosureProps) => (
  <button
    type="button"
    {...props}
    className={cn(
      "group/disclosure flex h-8 w-full disabled-look cursor-pointer items-center gap-2 px-3 text-left text-label text-ink-mute focus-inset transition-colors enabled:hover:bg-surface-raised",
      className,
    )}
  >
    <Play
      aria-hidden
      className="size-2.5 shrink-0 fill-current stroke-none transition-transform duration-panel group-aria-expanded/disclosure:rotate-90"
    />
    {children}
  </button>
);
