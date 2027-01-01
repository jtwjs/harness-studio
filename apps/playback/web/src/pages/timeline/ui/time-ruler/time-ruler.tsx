import { shortDay } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import type { TimeTick } from "../../lib/time-ticks";
import type { BoardFold } from "../../model/board-scene";
import type { BoardSeam } from "../../model/board-seams";
import { tickClock } from "../../model/tick-clock";

interface TimeRulerProps {
  /** 바닥의 폭이다. */
  viewX: number;
  ticks: TimeTick[];
  folds: BoardFold[];
  seams: BoardSeam[];
}

export const TimeRuler = ({ viewX, ticks, folds, seams }: TimeRulerProps) => {
  /** 담은 칸의 폭이 바뀌면 글자는 그대로 두고 자리만 따라간다. */
  const ratioOf = (x: number) => `${(x / viewX) * 100}%`;

  return (
    <>
      {ticks.map(({ atMs, x, isBold }) => (
        <span
          key={atMs}
          className={cn(
            "absolute top-1.5 -translate-x-1/2 font-mono text-value-small",
            isBold ? "font-semibold text-ink" : "text-ink-mute",
          )}
          style={{ left: ratioOf(x) }}
        >
          {tickClock(atMs)}
        </span>
      ))}
      {folds
        .filter(({ hasText }) => !hasText)
        .map(({ startMs, x, widthX }) => (
          <span
            key={startMs}
            aria-hidden
            className="absolute inset-y-0 bg-ink"
            style={{ left: ratioOf(x), width: ratioOf(widthX) }}
          />
        ))}
      {folds
        .filter(({ hasText }) => hasText)
        .map(({ startMs, length, x, widthX }) => (
          <span
            key={startMs}
            aria-hidden
            className="absolute inset-y-0 flex -translate-x-1/2 items-center bg-ink px-2 text-label font-semibold whitespace-nowrap text-surface"
            style={{ left: ratioOf(x + widthX / 2) }}
          >
            {length}
          </span>
        ))}
      {seams.map(({ next: { side, day }, x, widthX }) => (
        <span
          key={side}
          aria-hidden
          className="absolute inset-y-0 flex items-center justify-center bg-surface font-mono text-value-small font-semibold text-ink"
          style={{ left: ratioOf(x), width: ratioOf(widthX) }}
        >
          {shortDay(day)}
        </span>
      ))}
    </>
  );
};
