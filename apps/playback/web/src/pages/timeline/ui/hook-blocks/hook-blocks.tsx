import type { DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import { countDay } from "../../model/count-day";

interface HookBlocksProps {
  actions: DayResponse["actions"];
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
}

export const HookBlocks = ({ actions, workKey }: HookBlocksProps) => {
  const inDay = countDay(actions, null).blocks;
  const inWork = workKey === null ? null : countDay(actions, workKey).blocks;

  return (
    <div
      role="group"
      aria-label="훅 막음"
      className="flex shrink-0 items-center gap-1"
    >
      <svg aria-hidden width={16} height={16}>
        <circle cx={8} cy={8} r={6} className="fill-device-hook stroke-ink" />
      </svg>
      <span className="hidden text-label text-ink-body @named-counts:inline">
        훅 막음
      </span>
      <span className="font-mono text-value">
        <span
          className={cn(
            (inWork ?? inDay) === 0
              ? "text-ink-mute"
              : "font-semibold text-ink",
          )}
        >
          {inWork ?? inDay}
        </span>
        {inWork !== null && (
          <span className="text-value-small text-ink-mute">{`/${inDay}`}</span>
        )}
      </span>
    </div>
  );
};
