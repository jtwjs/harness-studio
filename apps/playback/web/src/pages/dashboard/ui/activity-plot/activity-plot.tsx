import { projectInk } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { useElementWidth } from "@/shared/model/element-width";
import { useIsWideWindow } from "@/shared/model/wide-window";

import { NONE_WORDS } from "../../config/none-words";
import { PLOT_Y } from "../../config/plot-size";
import {
  type ActivityBar,
  type ActivityLine,
  activityPlot,
} from "../../model/activity-plot";
import { barWords, hasBarWords } from "../../model/activity-words";

const NUMBER = "font-mono text-value-small";
const WORD_GAP_Y = 5;
const TICK_WORD_Y = 4;
const TICK_GAP_X = 8;
const DOT_R = 4;
const NO_RECORD_Y = 8;
const NO_RECORD_WORD_GAP_Y = 6;
/** 「기록 없음」이 들어갈 폭(px)이다. */
const NO_RECORD_WORD_X = 56;

type Plot = ReturnType<typeof activityPlot>;

interface ActivityPlotProps {
  bars: ActivityBar[];
  lines: ActivityLine[];
  days: PeriodDays;
  isSingleProject: boolean;
}

/** 같은 값을 표로도 주는 자리에 둔다. */
export const ActivityPlot = ({
  bars,
  lines,
  days,
  isSingleProject,
}: ActivityPlotProps) => {
  const { width, measure } = useElementWidth();
  const isNarrowWindow = !useIsWideWindow();
  const plot = width && activityPlot(bars, { width, days, isNarrowWindow });
  const [only] = lines;

  return (
    <div aria-hidden className="pl-10">
      <div ref={measure} style={{ height: PLOT_Y.height }}>
        {plot && (
          <svg
            width={width}
            height={PLOT_Y.height}
            className="block overflow-visible"
          >
            <Ticks ticks={plot.ticks} width={width} />
            <Bars
              bars={plot.bars}
              fillClassName={
                isSingleProject && only
                  ? cn("fill-current", projectInk(only.colorIndex))
                  : "fill-line"
              }
            />
            {!isSingleProject &&
              lines
                .toReversed()
                .map((line) => (
                  <Line
                    key={line.key}
                    points={plot.pointsOf(line)}
                    inkClassName={projectInk(line.colorIndex)}
                    hasDots={plot.hasDots}
                  />
                ))}
            <Floor plot={plot} width={width} />
          </svg>
        )}
      </div>
      <div className="mt-1 flex h-4">
        {bars.map((bar, index) => (
          <span
            key={bar.startMs}
            className={cn(
              NUMBER,
              "flex min-w-0 flex-1 justify-center whitespace-nowrap text-ink-mute",
            )}
          >
            {hasBarWords(index, { days, isNarrowWindow }) &&
              barWords(bar, days)}
          </span>
        ))}
      </div>
    </div>
  );
};

const Ticks = ({ ticks, width }: Pick<Plot, "ticks"> & { width: number }) =>
  ticks.map(({ count, y }) => (
    <g key={count}>
      {count > 0 && <path d={`M0 ${y}H${width}`} className="stroke-line" />}
      <text
        x={-TICK_GAP_X}
        y={y + TICK_WORD_Y}
        textAnchor="end"
        className={cn(NUMBER, "fill-ink-mute")}
      >
        {formatCount(count)}
      </text>
    </g>
  ));

interface BarsProps extends Pick<Plot, "bars"> {
  fillClassName: string;
}

const Bars = ({ bars, fillClassName }: BarsProps) =>
  bars.map(({ index, total, x, y, width, height, centerX, isCounted }) => (
    <g key={index}>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        className={fillClassName}
      />
      {isCounted && (
        <text
          x={centerX}
          y={y - WORD_GAP_Y}
          textAnchor="middle"
          className={cn(NUMBER, "fill-ink-body")}
        >
          {formatCount(total)}
        </text>
      )}
    </g>
  ));

interface LineProps {
  points: ReturnType<Plot["pointsOf"]>;
  inkClassName: string;
  hasDots: boolean;
}

const Line = ({ points, inkClassName, hasDots }: LineProps) => (
  <g className={inkClassName}>
    <polyline
      points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
    />
    {hasDots &&
      points.map(({ index, x, y }) => (
        <circle
          key={index}
          cx={x}
          cy={y}
          r={DOT_R}
          fill="currentColor"
          strokeWidth={2}
          className="stroke-surface"
        />
      ))}
  </g>
);

interface FloorProps {
  plot: Pick<Plot, "unrecordedX" | "startedX">;
  width: number;
}

const Floor = ({ plot: { unrecordedX, startedX }, width }: FloorProps) => {
  const y = PLOT_Y.floor + 0.5;

  return (
    <>
      {unrecordedX > 0 && (
        <rect
          y={PLOT_Y.floor - NO_RECORD_Y}
          width={unrecordedX}
          height={NO_RECORD_Y}
          className="fill-base-none"
        />
      )}
      {unrecordedX >= NO_RECORD_WORD_X && (
        <text
          x={unrecordedX / 2}
          y={PLOT_Y.floor - NO_RECORD_Y - NO_RECORD_WORD_GAP_Y}
          textAnchor="middle"
          className="fill-ink-mute text-label"
        >
          {NONE_WORDS["no-record"]}
        </text>
      )}
      <path d={`M0 ${y}H${startedX}`} className="stroke-base-read" />
      {startedX < width && (
        <path
          d={`M${startedX} ${y}H${width}`}
          strokeDasharray="2 3"
          className="stroke-base-future"
        />
      )}
    </>
  );
};
