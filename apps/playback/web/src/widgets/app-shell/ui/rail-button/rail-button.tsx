import type { ComponentProps } from "react";

import { IconButton } from "@/shared/ui/icon-button";
import { Tooltip } from "@/shared/ui/tooltip";

export const RailButton = (
  props: Omit<ComponentProps<typeof IconButton>, "className">,
) => (
  <Tooltip
    side="right"
    content={<span className="font-semibold text-ink">{props.label}</span>}
  >
    <IconButton
      {...props}
      className="relative h-9 w-10 border-transparent text-rail-ink focus-visible:outline-rail-focus enabled:hover:bg-rail-open aria-expanded:bg-rail-open"
    />
  </Tooltip>
);
