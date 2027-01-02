import { projectInk } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { useElementWidth } from "@/shared/model/element-width";

import { GRAPH_Y } from "../../config/plot-size";
import {
  type CardPeriod,
  graphPlot,
  graphSlots,
  type GraphTick,
  graphTicks,
  graphWords,
} from "../../model/card-graph";

const NO_RECORD_Y = 4;
const FLOOR_Y = GRAPH_Y + 0.5;

interface CardGraphProps {
  name: string;
  /** 색을 받지 못한 프로젝트는 `null`이다. */
  colorIndex: number | null;
  slotCounts: number[];
  actionTotal: number;
  period: CardPeriod;
}

export const CardGraph = ({
  name,
  colorIndex,
  slotCounts,
  actionTotal,
  period,
}: CardGraphProps) => {
  const { width, measure } = useElementWidth();
  const { days } = period;
  const slots = graphSlots(period, slotCounts);
  const ticks = graphTicks(slots, days);
  const { every, most } = graphWords(slots, days);
  const plot = width && graphPlot(slots, width);

  return (
    <div className="flex flex-col gap-2">
      <p className="flex justify-between text-label whitespace-nowrap text-ink-mute">
        <span>{every}</span>
        <span>{most}</span>
      </p>
      <div
        role="img"
        aria-label={`${name}의 행동 수. 합 ${formatCount(actionTotal)}, ${most}`}
      >
        <div ref={measure} style={{ height: GRAPH_Y }}>
          {plot && (
            <svg
              width={width}
              height={GRAPH_Y}
              shapeRendering="crispEdges"
              className="block overflow-visible"
            >
              {ticks.slice(1).map(({ index }) => (
                <path
                  key={index}
                  d={`M${plot.leftOf(index) + 0.5} 0V${GRAPH_Y}`}
                  className="stroke-line"
                />
              ))}
              <g className={cn("fill-current", projectInk(colorIndex))}>
                {plot.bars.map(({ index, ...bar }) => (
                  <rect key={index} {...bar} />
                ))}
              </g>
              {plot.unrecordedX > 0 && (
                <rect
                  y={GRAPH_Y - NO_RECORD_Y}
                  width={plot.unrecordedX}
                  height={NO_RECORD_Y}
                  className="fill-base-none"
                />
              )}
              <path
                d={`M0 ${FLOOR_Y}H${plot.startedX}`}
                className="stroke-base-read"
              />
              {plot.startedX < width && (
                <path
                  d={`M${plot.startedX} ${FLOOR_Y}H${width}`}
                  strokeDasharray="2 3"
                  className="stroke-base-future"
                />
              )}
            </svg>
          )}
        </div>
        {days === 7 ? (
          <Weekdays ticks={ticks} />
        ) : (
          <TickWords ticks={ticks} slotCount={slots.length} />
        )}
      </div>
    </div>
  );
};

const Weekdays = ({ ticks }: { ticks: GraphTick[] }) => (
  <div className="flex h-4 translate-y-0.5 text-label">
    {ticks.map(({ index, words, isActiveDay }) => (
      <span
        key={index}
        className={cn(
          "flex-1 text-center",
          isActiveDay ? "font-semibold text-ink" : "text-ink-mute",
        )}
      >
        {words}
      </span>
    ))}
  </div>
);

interface TickWordsProps {
  ticks: GraphTick[];
  slotCount: number;
}

const TickWords = ({ ticks, slotCount }: TickWordsProps) => (
  <div className="relative h-4 translate-y-0.5 font-mono text-value-small text-ink-mute">
    {ticks.map(({ index, words }) => (
      <span
        key={index}
        className={cn("absolute whitespace-nowrap", index > 0 && "pl-1")}
        style={{ left: `${(index / slotCount) * 100}%` }}
      >
        {words}
      </span>
    ))}
  </div>
);
