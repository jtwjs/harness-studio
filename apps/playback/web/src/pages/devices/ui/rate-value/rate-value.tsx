import { NO_COUNT_WORDS } from "@/entities/day";
import { formatBlockedRate } from "@/entities/rule";
import type { Ratio } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { NoValue } from "@/shared/ui/no-value";

import { NoRecordBar } from "../no-record-bar";

interface RateValueProps {
  rate: Ratio;
  isStrong?: boolean;
}

/** 「1.2%」 꼴이다. */
export const RateValue = ({ rate, isStrong = false }: RateValueProps) => {
  if ("none" in rate) {
    return rate.none === "no-record" ? (
      <NoRecordBar className="w-9" />
    ) : (
      <NoValue>{NO_COUNT_WORDS[rate.none]}</NoValue>
    );
  }

  return (
    <span
      className={cn(
        "font-mono text-value text-ink",
        isStrong && rate.part > 0 && "font-semibold",
      )}
    >
      {formatBlockedRate(rate)}
    </span>
  );
};
