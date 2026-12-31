import type { ComponentProps } from "react";

import { type LentProps, useLentElement } from "@/shared/model/lent-element";
import { Tooltip } from "@/shared/ui/tooltip";

interface AttachedTooltipProps extends Omit<
  ComponentProps<typeof Tooltip>,
  "children"
> {
  /** 이미 그려진 것이다. */
  element: HTMLElement;
}

/** 수가 많아 하나하나 감싸면 느린 것에, 올린 것에만 다는 풍선이다. */
export const AttachedTooltip = ({
  element,
  ...tooltip
}: AttachedTooltipProps) => (
  <Tooltip {...tooltip}>
    <LentTrigger element={element} />
  </Tooltip>
);

const LentTrigger = ({
  element,
  ...lent
}: LentProps & { element: HTMLElement }) => {
  useLentElement(element, lent);

  return null;
};
