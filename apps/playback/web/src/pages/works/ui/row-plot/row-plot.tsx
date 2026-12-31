import { NARROW_ROW_Y } from "../../config/row-heights";
import { type DeviceBar, hasNoRecord } from "../../model/period-bars";
import { slotsOfWork } from "../../model/slot-axis";
import type { TableScale } from "../../model/table-scale";
import { BarStack } from "../bar-stack";

const LINE_Y = 1;
const FLOOR_GAP_Y = 5;
const FRAME_GAP_Y = 4;
const NARROW_FRAME_GAP_Y = 2;
const NO_RECORD_Y = 8;

interface RowPlotProps {
  bars: DeviceBar[];
  scale: TableScale;
  rowY: number;
  /** 테두리로 두를 일한 때다. */
  worked?: { startedAt: string; endedAt: string };
}

export const RowPlot = ({
  bars,
  scale: { axis, most, comeCount },
  rowY,
  worked,
}: RowPlotProps) => {
  const plotY = rowY - LINE_Y;
  const floorY = plotY - FLOOR_GAP_Y;
  const frameTop = rowY === NARROW_ROW_Y ? NARROW_FRAME_GAP_Y : FRAME_GAP_Y;
  const isAllUnrecorded = bars.every(hasNoRecord);
  const span = worked && slotsOfWork(bars, worked);
  const frame = span && axis?.frameOf(span.first, span.last);

  return (
    <div role="cell" className="min-w-0 flex-1 overflow-hidden">
      {axis && (
        <svg
          aria-hidden
          width={axis.width}
          height={plotY}
          shapeRendering="crispEdges"
          className="block"
        >
          {frame && (
            <rect
              x={frame.left + 0.5}
              y={frameTop + 0.5}
              width={frame.width - 1}
              height={floorY - frameTop - 1}
              className="fill-none stroke-line-control"
            />
          )}
          {isAllUnrecorded ? (
            <rect
              y={floorY - NO_RECORD_Y}
              width={axis.width}
              height={NO_RECORD_Y}
              rx={2}
              className="fill-base-none"
            />
          ) : (
            <BarStack
              bars={bars}
              axis={axis}
              floorY={floorY}
              height={floorY - frameTop - 1}
              most={most}
              comeCount={comeCount}
              floor="row"
            />
          )}
        </svg>
      )}
    </div>
  );
};
