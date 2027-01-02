import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { Ref } from "react";

import { cn } from "@/shared/lib/cn";
import { IconButton } from "@/shared/ui/icon-button";
import { Kbd } from "@/shared/ui/kbd";
import { Tooltip } from "@/shared/ui/tooltip";

interface SideMenuButtonProps {
  isWidened: boolean;
  /** 가림막 위에 뜬다. */
  isFloating?: boolean;
  ref?: Ref<HTMLButtonElement>;
  onPress: () => void;
}

export const SideMenuButton = ({
  isWidened,
  isFloating = false,
  ref,
  onPress,
}: SideMenuButtonProps) => {
  const label = isWidened ? "메뉴 줄이기" : "메뉴 넓히기";

  return (
    <Tooltip
      side="bottom"
      content={
        <span className="flex items-center gap-2 font-semibold text-ink">
          {label}
          <Kbd>m</Kbd>
        </span>
      }
    >
      <IconButton
        ref={ref}
        label={label}
        onClick={onPress}
        className={cn(
          "enabled:hover:bg-base-none enabled:hover:text-ink",
          isFloating ? "bg-surface-overlay" : "border-transparent",
        )}
      >
        {isWidened ? <PanelLeftClose /> : <PanelLeftOpen />}
      </IconButton>
    </Tooltip>
  );
};
