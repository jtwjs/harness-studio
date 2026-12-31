import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useState,
} from "react";

import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/model/element-width";
import { Tooltip } from "@/shared/ui/tooltip";

import { NO_COUNT_WORDS } from "../../config/day-words.ts";
import type { PeriodSlot } from "../../model/period.ts";
import {
  comeSlots,
  type SlotAxis,
  slotAxis,
  slotTicks,
} from "../../model/slot-axis.ts";
import { type BarCounts, mostStacked } from "../../model/stacked-bars.ts";
import { BarStack } from "../bar-stack";

const PLOT_Y = 72;
const FLOOR_Y = 70;
const NO_RECORD_Y = 8;

interface PeriodPlotProps<Bar extends PeriodSlot> {
  label: string;
  bars: Bar[];
  days: PeriodDays;
  /** 기록을 읽은 때다. 이 뒤는 아직 오지 않은 때다. */
  readAt: string;
  countsOf: (bar: Bar) => BarCounts;
  /** 막대로 옮겼을 때 읽는 글이다. */
  wordsOf: (bar: Bar) => string;
  /** 막대 옆에 뜨는 풍선이다. */
  renderNote: (bar: Bar) => ReactNode;
}

export const PeriodPlot = <Bar extends PeriodSlot>({
  label,
  bars,
  days,
  readAt,
  countsOf,
  wordsOf,
  renderNote,
}: PeriodPlotProps<Bar>) => {
  const comeCount = comeSlots(bars, readAt);
  const lastIndex = Math.max(comeCount - 1, 0);
  const [index, setIndex] = useState(lastIndex);
  const [isHovered, setIsHovered] = useState(false);
  const [isKeyed, setIsKeyed] = useState(false);
  const { width, measure } = useElementWidth();
  const axis = width === null ? null : slotAxis(width, bars.length);
  const isReading = isHovered || isKeyed;
  const bar = bars[index];

  const pressKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const targets: Partial<Record<string, number>> = {
      Home: 0,
      End: lastIndex,
      ArrowLeft: Math.max(index - 1, 0),
      ArrowRight: Math.min(index + 1, lastIndex),
    };
    const target = targets[event.key];
    if (target === undefined) return;

    event.preventDefault();
    setIsKeyed(true);
    setIndex(target);
  };
  const pointAt = ({ clientX, currentTarget }: PointerEvent) => {
    if (!axis) return;

    const { left } = currentTarget.getBoundingClientRect();
    const pointed = axis.indexAt(clientX - left);
    setIsHovered(pointed <= lastIndex);
    if (pointed <= lastIndex) setIndex(pointed);
  };

  return (
    <div>
      <div
        ref={measure}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={lastIndex}
        aria-valuenow={index}
        aria-valuetext={bar && wordsOf(bar)}
        className="relative h-18 outline-none"
        onFocus={({ currentTarget }) =>
          setIsKeyed(currentTarget.matches(":focus-visible"))
        }
        onBlur={() => setIsKeyed(false)}
        onKeyDown={pressKey}
        onPointerDown={pointAt}
        onPointerMove={pointAt}
        onPointerLeave={() => setIsHovered(false)}
      >
        {axis && (
          <>
            {isReading && (
              <span
                className="absolute inset-y-0 border-b-2 border-accent-ink bg-accent-soft"
                style={axis.columnOf(index)}
              />
            )}
            <Bars
              slots={bars}
              counts={bars.map(countsOf)}
              days={days}
              axis={axis}
              comeCount={comeCount}
            />
            {bar && (
              <Tooltip side="right" open={isReading} content={renderNote(bar)}>
                <span
                  className={cn(
                    "pointer-events-none absolute inset-y-0",
                    isKeyed && "border-2 border-accent-ink",
                  )}
                  style={axis.columnOf(index)}
                />
              </Tooltip>
            )}
          </>
        )}
      </div>
      <div aria-hidden className="relative mt-1 h-4">
        {axis &&
          slotTicks(bars, days).map((tick) => (
            <span
              key={tick.index}
              className="absolute font-mono text-value-small text-ink-mute"
              style={{ left: axis.leftOf(tick.index) }}
            >
              {tick.words}
            </span>
          ))}
      </div>
    </div>
  );
};

interface BarsProps {
  slots: PeriodSlot[];
  counts: BarCounts[];
  days: PeriodDays;
  axis: SlotAxis;
  /** 이미 온 칸의 수다. */
  comeCount: number;
}

const Bars = ({ slots, counts, days, axis, comeCount }: BarsProps) => {
  const unrecorded = counts.filter((count) => count === null).length;
  const isAllUnrecorded = unrecorded === counts.length;

  return (
    <svg
      aria-hidden
      width={axis.width}
      height={PLOT_Y}
      shapeRendering="crispEdges"
      className="absolute inset-0"
    >
      {slotTicks(slots, days)
        .slice(1)
        .map(({ index }) => (
          <path
            key={index}
            d={`M${axis.leftOf(index) + 0.5} 0V${PLOT_Y}`}
            className="stroke-line"
          />
        ))}
      <BarStack
        bars={counts}
        axis={axis}
        floorY={FLOOR_Y}
        height={FLOOR_Y}
        most={mostStacked(counts)}
        comeCount={comeCount}
        floor="ink"
      />
      {unrecorded > 0 && (
        <rect
          y={FLOOR_Y - NO_RECORD_Y}
          width={
            isAllUnrecorded
              ? axis.width
              : Math.max(axis.leftOf(unrecorded) - 2, 0)
          }
          height={NO_RECORD_Y}
          rx={2}
          className="fill-base-none"
        />
      )}
      {isAllUnrecorded && (
        <text y={54} className="fill-ink-body text-label">
          {NO_COUNT_WORDS["no-record"]}
        </text>
      )}
    </svg>
  );
};
