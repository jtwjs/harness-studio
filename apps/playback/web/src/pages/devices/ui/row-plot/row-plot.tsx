import { BarStack } from "@/entities/day";
import type { RuleRow } from "@/shared/api";

import type { RowScale } from "../../model/row-scale";
import { NoRecordBar } from "../no-record-bar";

const MARK_GAP_Y = 3;
const MARK_Y = 4;

interface RowPlotProps {
  row: RuleRow;
  scale: RowScale;
}

export const RowPlot = ({
  row,
  scale: {
    size: { height, floorY, barY },
    axis,
    most,
    comeCount,
    ticks,
    barsOf,
  },
}: RowPlotProps) => {
  const { counts, markedIndexes } = barsOf(row);

  return (
    <div role="cell" className="min-w-0 flex-1 overflow-hidden">
      {counts.every((count) => count === null) ? (
        <NoRecordBar className="w-full" />
      ) : (
        axis && (
          <svg
            aria-hidden
            width={axis.width}
            height={height}
            shapeRendering="crispEdges"
            className="block"
          >
            {ticks.slice(1).map(({ index }) => (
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
              floor="row"
            />
            {markedIndexes.map((index) => (
              <rect
                key={index}
                x={axis.leftOf(index)}
                y={floorY + MARK_GAP_Y}
                width={axis.barX}
                height={MARK_Y}
                className="fill-ink"
              />
            ))}
          </svg>
        )
      )}
    </div>
  );
};
