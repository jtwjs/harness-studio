import { cva } from "class-variance-authority";
import { Fragment } from "react";

import { recordSpans } from "../../model/record-spans.ts";
import type { SlotAxis } from "../../model/slot-axis.ts";
import {
  type BarCounts,
  NO_COUNTS,
  stackBars,
} from "../../model/stacked-bars.ts";

const floorStyle = cva("", {
  variants: {
    floor: { ink: "", row: "stroke-base-row" },
    time: { come: "", future: "" },
  },
  compoundVariants: [
    { floor: "ink", time: "come", className: "stroke-ink" },
    { floor: "ink", time: "future", className: "stroke-base-future" },
  ],
});

interface BarStackProps {
  bars: BarCounts[];
  axis: SlotAxis;
  /** 막대가 서는 바닥의 y(px)다. */
  floorY: number;
  /** 막대가 설 자리의 높이(px)다. */
  height: number;
  /** 같은 눈금을 쓰는 칸 가운데 가장 많은 수다. */
  most: number;
  /** 이미 온 칸의 수다. */
  comeCount: number;
  floor: "ink" | "row";
}

/** `svg` 안에 둔다. 바닥선은 기록이 있는 칸의 밑에만 있고, 아직 오지 않은 칸은 점선이다. */
export const BarStack = ({
  bars,
  axis,
  floorY,
  height,
  most,
  comeCount,
  floor,
}: BarStackProps) => {
  const recorded = recordSpans(bars, { axis, comeCount }).filter(
    ({ isRecorded }) => isRecorded,
  );
  const hasFuture =
    comeCount < bars.length && bars.some((counts) => counts !== null);

  return (
    <>
      {stackBars(
        bars.map((counts) => ({ ...NO_COUNTS, ...counts })),
        { height, most },
      ).map(({ hook, rule }, index) => (
        <Fragment key={index}>
          {rule > 0 && (
            <rect
              x={axis.leftOf(index)}
              y={floorY - rule}
              width={axis.barX}
              height={rule}
              className="fill-device-rule"
            />
          )}
          {hook > 0 && (
            <rect
              x={axis.leftOf(index)}
              y={floorY - rule - hook}
              width={axis.barX}
              height={hook}
              className="fill-device-hook"
            />
          )}
        </Fragment>
      ))}
      {recorded.map(({ left, right }) => (
        <path
          key={left}
          d={`M${left} ${floorY + 0.5}H${right}`}
          className={floorStyle({ floor, time: "come" })}
        />
      ))}
      {hasFuture && (
        <path
          d={`M${axis.leftOf(comeCount)} ${floorY + 0.5}H${axis.width}`}
          strokeDasharray="2 3"
          className={floorStyle({ floor, time: "future" })}
        />
      )}
    </>
  );
};
