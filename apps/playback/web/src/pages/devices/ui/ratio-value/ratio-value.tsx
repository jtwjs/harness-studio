import { NO_COUNT_WORDS } from "@/entities/day";
import type { Ratio } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import { NoRecordBar } from "../no-record-bar";

interface RatioValueProps {
  ratio: Ratio;
  /** 앞의 수도 뒤의 수와 같은 크기로 쓴다. */
  isSmall?: boolean;
}

/** 「3/126」 꼴이다. */
export const RatioValue = ({ ratio, isSmall = false }: RatioValueProps) => {
  if ("none" in ratio) {
    return ratio.none === "no-record" ? (
      <NoRecordBar className="w-10" />
    ) : (
      <NoValue>{NO_COUNT_WORDS[ratio.none]}</NoValue>
    );
  }

  return (
    <span className="font-mono text-value-small whitespace-nowrap text-ink-mute">
      <span
        className={cn(
          !isSmall && "text-value",
          ratio.part > 0 && "font-semibold text-ink",
        )}
      >
        {formatCount(ratio.part)}
      </span>
      {`/${formatCount(ratio.whole)}`}
    </span>
  );
};
