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
import { recordSpans } from "../../model/record-spans.ts";
import {
  countStartedSlots,
  type SlotAxis,
  slotAxis,
  slotTicks,
} from "../../model/slot-axis.ts";
import {
  type BarCounts,
  mostStacked,
  stackedY,
} from "../../model/stacked-bars.ts";
import { BarStack } from "../bar-stack";

const MARK_GAP_Y = 3;
const MARK_Y = 4;
const NO_RECORD_Y = 8;
const NO_RECORD_WORD_GAP_Y = 16;

interface PlotSize {
  height: number;
  /** 막대가 서는 바닥의 y(px)다. */
  floorY: number;
  /** 막대가 설 자리의 높이(px)다. */
  barY: number;
}

interface PeriodPlotProps<Bar extends PeriodSlot> {
  label: string;
  bars: Bar[];
  days: PeriodDays;
  /** 기록을 읽은 때다. 이 뒤는 아직 오지 않은 때다. */
  readAt: string;
  size: PlotSize;
  /** 막대 하나의 위에 적는 글이다. */
  caption?: { index: number; words: string };
  countsOf: (bar: Bar) => BarCounts;
  /** 바닥선 아래에 눈금을 둘 막대를 고른다. */
  isMarked?: (bar: Bar) => boolean;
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
  size,
  caption,
  countsOf,
  isMarked,
  wordsOf,
  renderNote,
}: PeriodPlotProps<Bar>) => {
  const comeCount = countStartedSlots(bars, readAt);
  const lastIndex = Math.max(comeCount - 1, 0);
  const [index, setIndex] = useState(lastIndex);
  const [isHovered, setIsHovered] = useState(false);
  const [isKeyed, setIsKeyed] = useState(false);
  const { width, measure } = useElementWidth();
  const axis = width === null ? null : slotAxis(width, bars.length);
  const isReading = isHovered || isKeyed;
  const bar = bars[index];
  const counts = bars.map(countsOf);
  const most = mostStacked(counts);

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
        className="relative outline-none"
        style={{ height: size.height }}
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
              counts={counts}
              most={most}
              size={size}
              days={days}
              axis={axis}
              comeCount={comeCount}
              marked={isMarked ? bars.map(isMarked) : []}
            />
            {caption && (
              <span
                aria-hidden
                className="pointer-events-none absolute -translate-x-1/2 font-mono text-value-small font-semibold text-ink"
                style={{
                  left: axis.leftOf(caption.index) + axis.barX / 2,
                  bottom:
                    size.height -
                    size.floorY +
                    stackedY(counts[caption.index] ?? null, {
                      height: size.barY,
                      most,
                    }),
                }}
              >
                {caption.words}
              </span>
            )}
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
  /** 가장 많은 칸의 수다. */
  most: number;
  size: PlotSize;
  days: PeriodDays;
  axis: SlotAxis;
  /** 이미 온 칸의 수다. */
  comeCount: number;
  /** 칸마다 바닥선 아래에 눈금을 두는지다. */
  marked: boolean[];
}

const Bars = ({
  slots,
  counts,
  most,
  size: { height, floorY, barY },
  days,
  axis,
  comeCount,
  marked,
}: BarsProps) => {
  const isAllUnrecorded = counts.every((count) => count === null);
  const unrecorded = recordSpans(counts, { axis, comeCount }).filter(
    ({ isRecorded }) => !isRecorded,
  );

  return (
    <svg
      aria-hidden
      width={axis.width}
      height={height}
      shapeRendering="crispEdges"
      className="absolute inset-0"
    >
      {slotTicks(slots, days)
        .slice(1)
        .map(({ index }) => (
          <path
            key={index}
            d={`M${axis.leftOf(index) + 0.5} 0V${height}`}
            className="stroke-line"
          />
        ))}
      <BarStack
        bars={counts}
        axis={axis}
        floorY={floorY}
        height={barY}
        most={most}
        comeCount={comeCount}
        floor="ink"
      />
      {marked.map(
        (isMarked, index) =>
          isMarked && (
            <rect
              key={index}
              x={axis.leftOf(index)}
              y={floorY + MARK_GAP_Y}
              width={axis.barX}
              height={MARK_Y}
              className="fill-ink"
            />
          ),
      )}
      {unrecorded.map(({ left, right }) => (
        <rect
          key={left}
          x={left}
          y={floorY - NO_RECORD_Y}
          width={right - left}
          height={NO_RECORD_Y}
          rx={2}
          className="fill-base-none"
        />
      ))}
      {isAllUnrecorded && (
        <text
          y={floorY - NO_RECORD_WORD_GAP_Y}
          className="fill-ink-body text-label"
        >
          {NO_COUNT_WORDS["no-record"]}
        </text>
      )}
    </svg>
  );
};
