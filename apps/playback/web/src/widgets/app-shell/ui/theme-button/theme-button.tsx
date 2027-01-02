import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/shared/model/theme";
import { IconButton } from "@/shared/ui/icon-button";
import { Tooltip } from "@/shared/ui/tooltip";

export const ThemeButton = () => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "밝은 모드로 바꾸기" : "어두운 모드로 바꾸기";

  return (
    <Tooltip
      side="bottom"
      content={<span className="font-semibold text-ink">{label}</span>}
    >
      <IconButton
        label={label}
        onClick={toggleTheme}
        className="border-transparent enabled:hover:bg-base-none enabled:hover:text-ink"
      >
        {isDark ? <Sun /> : <Moon />}
      </IconButton>
    </Tooltip>
  );
};
