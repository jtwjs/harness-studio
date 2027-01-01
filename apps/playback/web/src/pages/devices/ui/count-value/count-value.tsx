import { NO_COUNT_WORDS } from "@/entities/day";
import type { Count } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import { NoRecordBar } from "../no-record-bar";

interface CountValueProps {
  count: Count;
  isStrong?: boolean;
}

export const CountValue = ({ count, isStrong = false }: CountValueProps) => {
  if ("none" in count) {
    return count.none === "no-record" ? (
      <NoRecordBar className="w-7" />
    ) : (
      <NoValue>{NO_COUNT_WORDS[count.none]}</NoValue>
    );
  }

  return (
    <span
      className={cn(
        "font-mono text-value text-ink",
        count.value === 0 && "text-ink-mute",
        isStrong && count.value > 0 && "font-semibold",
      )}
    >
      {formatCount(count.value)}
    </span>
  );
};
