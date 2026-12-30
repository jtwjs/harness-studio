import { formatClock } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import type { TimeTick } from "../../lib/time-ticks";
import type { BoardFold } from "../../model/board-scene";

const MINUTE_MS = 60_000;

const clockOf = (atMs: number) => {
  const seconds = Math.floor((atMs % MINUTE_MS) / 1000);

  return seconds === 0
    ? formatClock(atMs)
    : `${formatClock(atMs)}:${String(seconds).padStart(2, "0")}`;
};

interface TimeRulerProps {
  ticks: TimeTick[];
  folds: BoardFold[];
}

export const TimeRuler = ({ ticks, folds }: TimeRulerProps) => (
  <>
    {ticks.map(({ atMs, x, isBold }) => (
      <span
        key={atMs}
        className={cn(
          "absolute top-1.5 -translate-x-1/2 font-mono text-value-small",
          isBold ? "font-semibold text-ink" : "text-ink-mute",
        )}
        style={{ left: x }}
      >
        {clockOf(atMs)}
      </span>
    ))}
    {folds.map(({ startMs, length, x, widthX }) => (
      <span
        key={startMs}
        aria-hidden
        className="absolute inset-y-0 flex -translate-x-1/2 items-center bg-ink px-2 text-label font-semibold whitespace-nowrap text-surface"
        style={{ left: x + widthX / 2 }}
      >
        {length}
      </span>
    ))}
  </>
);
