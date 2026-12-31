import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import { NO_RECORD } from "../../config/devices";

interface BlockCountProps {
  /** 기록이 없으면 `null`이다. */
  count: number | null;
}

export const BlockCount = ({ count }: BlockCountProps) => (
  <span
    role="cell"
    className="flex min-w-6 shrink-0 items-center justify-end font-mono text-value"
  >
    {count === null ? (
      <span
        role="img"
        aria-label={NO_RECORD}
        title={NO_RECORD}
        className="h-2 w-6 rounded-xs bg-base-none"
      />
    ) : (
      <span
        className={cn(count === 0 ? "text-ink-mute" : "font-semibold text-ink")}
      >
        {formatCount(count)}
      </span>
    )}
  </span>
);
