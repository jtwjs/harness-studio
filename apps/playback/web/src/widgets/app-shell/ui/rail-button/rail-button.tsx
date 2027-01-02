import type { ComponentProps } from "react";

import { RailItem } from "../rail-item";

interface RailButtonProps
  extends
    Pick<
      ComponentProps<typeof RailItem>,
      "isWidened" | "icon" | "name" | "shrunkName" | "badge"
    >,
    Pick<
      ComponentProps<"button">,
      "aria-label" | "aria-haspopup" | "aria-expanded" | "onClick"
    > {}

export const RailButton = ({
  isWidened,
  icon,
  name,
  shrunkName,
  badge,
  "aria-label": label,
  ...props
}: RailButtonProps) => (
  <RailItem
    isWidened={isWidened}
    icon={icon}
    name={name}
    shrunkName={shrunkName}
    badge={badge}
  >
    {(root) => (
      <button
        type="button"
        {...props}
        {...root}
        aria-label={label ?? root["aria-label"]}
      />
    )}
  </RailItem>
);
