import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { IconButton } from "@/shared/ui/icon-button";
import { Kbd } from "@/shared/ui/kbd";
import { Tooltip } from "@/shared/ui/tooltip";

interface SideMenuButtonProps {
  isWidened: boolean;
  onToggle: () => void;
}

export const SideMenuButton = ({
  isWidened,
  onToggle,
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
        label={label}
        onClick={onToggle}
        className="border-transparent enabled:hover:bg-base-none enabled:hover:text-ink"
      >
        {isWidened ? <PanelLeftClose /> : <PanelLeftOpen />}
      </IconButton>
    </Tooltip>
  );
};
