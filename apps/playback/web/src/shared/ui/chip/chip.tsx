import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

interface ChipProps extends ComponentProps<"button"> {
  /** 메뉴를 여는 칩은 눌린 상태가 없어 `aria-pressed`를 줄 수 없다. 거른 것이 있으면 이것으로 고른 모양을 낸다. */
  "data-selected"?: boolean;
}

const isOn = (value: ChipProps["aria-pressed" | "aria-haspopup"]) =>
  value !== undefined && value !== false && value !== "false";

export const Chip = ({ className, children, ...props }: ChipProps) => {
  const isSelected = props["data-selected"] || isOn(props["aria-pressed"]);

  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex h-6 min-w-6 disabled-look cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 text-label whitespace-nowrap transition-colors",
        isSelected
          ? "border-accent bg-accent-soft font-semibold text-ink"
          : "border-line-strong text-ink-body enabled:hover:bg-surface-raised",
        className,
      )}
    >
      {children}
      {isOn(props["aria-haspopup"]) && (
        <ChevronDown aria-hidden className="size-4 stroke-[1.5]" />
      )}
    </button>
  );
};
