import { BarStack } from "@/entities/day";
import type { RuleRow } from "@/shared/api";

import { stackBlocks } from "../../model/block-bars";
import type { HookScale } from "../../model/hook-scale";
import { NoRecordBar } from "../no-record-bar";

const PLOT_Y = 47;
const FLOOR_Y = 42;
const BAR_Y = 38;

interface HookPlotProps {
  row: RuleRow;
  scale: HookScale;
}

export const HookPlot = ({
  row,
  scale: { axis, most, comeCount, ticks, barsOf },
}: HookPlotProps) => {
  const counts = barsOf(row).map(stackBlocks);

  return (
    <div role="cell" className="min-w-0 flex-1 overflow-hidden">
      {counts.every((count) => count === null) ? (
        <NoRecordBar className="w-full" />
      ) : (
        axis && (
          <svg
            aria-hidden
            width={axis.width}
            height={PLOT_Y}
            shapeRendering="crispEdges"
            className="block"
          >
            {ticks.slice(1).map(({ index }) => (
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
              height={BAR_Y}
              most={most}
              comeCount={comeCount}
              floor="row"
            />
          </svg>
        )
      )}
    </div>
  );
};
