import { Switch as SwitchPrimitive } from "radix-ui";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

export const Switch = ({
  className,
  ...props
}: Omit<
  ComponentProps<typeof SwitchPrimitive.Root>,
  "asChild" | "children"
>) => (
  <SwitchPrimitive.Root
    {...props}
    className={cn(
      "group/switch inline-flex h-6 w-10 shrink-0 disabled-look cursor-pointer items-center rounded-lg border border-line-strong bg-surface-raised transition-colors enabled:data-[state=checked]:border-accent enabled:data-[state=checked]:bg-accent",
      className,
    )}
  >
    <SwitchPrimitive.Thumb className="size-4 translate-x-0.75 rounded-md bg-ink-mute transition group-disabled/switch:bg-ink-faint data-[state=checked]:translate-x-4.75 group-enabled/switch:data-[state=checked]:bg-on-accent" />
  </SwitchPrimitive.Root>
);
