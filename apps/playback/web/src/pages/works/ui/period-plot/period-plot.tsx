import { type KeyboardEvent, type PointerEvent, useState } from "react";

import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/model/element-width";
import { Tooltip } from "@/shared/ui/tooltip";

import { DEVICES, NO_RECORD } from "../../config/devices";
import { barWords, rangeWords, unknownWorkWords } from "../../model/bar-words";
import { hasNoRecord, type PeriodBar } from "../../model/period-bars";
import { slotAxis, slotTicks } from "../../model/slot-axis";
import { stackBars } from "../../model/stacked-bars";
import { DeviceCount } from "../device-count";

const PLOT_Y = 72;
const FLOOR_Y = 70;
const NO_RECORD_Y = 8;

interface PeriodPlotProps {
  bars: PeriodBar[];
  days: PeriodDays;
  readAt: string;
}

export const PeriodPlot = ({ bars, days, readAt }: PeriodPlotProps) => {
  const comeCount = bars.filter(
    ({ startMs }) => startMs <= Date.parse(readAt),
  ).length;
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
        aria-label="막히거나 위반한 때"
        aria-valuemin={0}
        aria-valuemax={lastIndex}
        aria-valuenow={index}
        aria-valuetext={bar && barWords(bar, days)}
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
        {axis && width !== null && (
          <>
            {isReading && (
              <span
                className="absolute inset-y-0 border-b-2 border-accent-ink bg-accent-soft"
                style={axis.columnOf(index)}
              />
            )}
            <Bars
              bars={bars}
              days={days}
              axis={axis}
              width={width}
              comeCount={comeCount}
            />
            {bar && (
              <Tooltip
                side="right"
                open={isReading}
                content={<BarNote bar={bar} days={days} />}
              >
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
  bars: PeriodBar[];
  days: PeriodDays;
  axis: ReturnType<typeof slotAxis>;
  width: number;
  /** 이미 온 칸의 수다. */
  comeCount: number;
}

const Bars = ({ bars, days, axis, width, comeCount }: BarsProps) => {
  const counts = bars.map(({ hook, rule }) => ({
    hook: hook ?? 0,
    rule: rule ?? 0,
  }));
  const heights = stackBars(counts, {
    height: FLOOR_Y,
    most: Math.max(...counts.map(({ hook, rule }) => hook + rule)),
  });
  const unrecorded = bars.filter(hasNoRecord).length;
  const isAllUnrecorded = unrecorded === bars.length;
  const recordedX = isAllUnrecorded ? width : axis.leftOf(unrecorded);
  const comeX = comeCount === bars.length ? width : axis.leftOf(comeCount);

  return (
    <svg
      aria-hidden
      width={width}
      height={PLOT_Y}
      shapeRendering="crispEdges"
      className="absolute inset-0"
    >
      {slotTicks(bars, days)
        .slice(1)
        .map(({ index }) => (
          <path
            key={index}
            d={`M${axis.leftOf(index) + 0.5} 0V${PLOT_Y}`}
            className="stroke-line"
          />
        ))}
      {heights.map(({ hook, rule }, index) => (
        <g key={index}>
          {rule > 0 && (
            <rect
              x={axis.leftOf(index)}
              y={FLOOR_Y - rule}
              width={axis.barX}
              height={rule}
              className="fill-device-rule"
            />
          )}
          {hook > 0 && (
            <rect
              x={axis.leftOf(index)}
              y={FLOOR_Y - rule - hook}
              width={axis.barX}
              height={hook}
              className="fill-device-hook"
            />
          )}
        </g>
      ))}
      {recordedX < comeX && (
        <path
          d={`M${recordedX} ${FLOOR_Y + 0.5}H${comeX}`}
          className="stroke-ink"
        />
      )}
      {comeX < width && !isAllUnrecorded && (
        <path
          d={`M${Math.max(comeX, recordedX)} ${FLOOR_Y + 0.5}H${width}`}
          strokeDasharray="2 3"
          className="stroke-base-future"
        />
      )}
      {unrecorded > 0 && (
        <rect
          y={FLOOR_Y - NO_RECORD_Y}
          width={isAllUnrecorded ? width : Math.max(recordedX - 2, 0)}
          height={NO_RECORD_Y}
          rx={2}
          className="fill-base-none"
        />
      )}
      {isAllUnrecorded && (
        <text y={54} className="fill-ink-body text-label">
          {NO_RECORD}
        </text>
      )}
    </svg>
  );
};

interface BarNoteProps {
  bar: PeriodBar;
  days: PeriodDays;
}

const BarNote = ({ bar, days }: BarNoteProps) => (
  <div className="flex min-w-40 flex-col gap-1">
    <p className="font-mono text-value-small font-semibold text-ink">
      {rangeWords(bar, days)}
    </p>
    {hasNoRecord(bar) ? (
      <p>{NO_RECORD}</p>
    ) : (
      DEVICES.map((device) => (
        <DeviceCount
          key={device}
          device={device}
          count={bar[device]}
          className="h-5 *:last:ml-auto"
        />
      ))
    )}
    {bar.unknownWork > 0 && <p>{unknownWorkWords(bar.unknownWork)}</p>}
  </div>
);
