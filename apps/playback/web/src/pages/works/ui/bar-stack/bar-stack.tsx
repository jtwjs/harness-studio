import { cva } from "class-variance-authority";
import { Fragment } from "react";

import {
  type DeviceBar,
  hasNoRecord,
  stackCounts,
} from "../../model/period-bars";
import type { SlotAxis } from "../../model/slot-axis";
import { stackBars } from "../../model/stacked-bars";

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
  bars: DeviceBar[];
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

/** `svg` 안에 둔다. 바닥선은 기록이 있는 칸부터이고, 아직 오지 않은 칸은 점선이다. */
export const BarStack = ({
  bars,
  axis,
  floorY,
  height,
  most,
  comeCount,
  floor,
}: BarStackProps) => {
  const unrecorded = bars.filter(hasNoRecord).length;
  const xOf = (count: number) =>
    count === bars.length ? axis.width : axis.leftOf(count);
  const recordedX = xOf(unrecorded);
  const comeX = Math.max(xOf(comeCount), recordedX);

  return (
    <>
      {stackBars(stackCounts(bars), { height, most }).map(
        ({ hook, rule }, index) => (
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
        ),
      )}
      {recordedX < comeX && (
        <path
          d={`M${recordedX} ${floorY + 0.5}H${comeX}`}
          className={floorStyle({ floor, time: "come" })}
        />
      )}
      {comeX < axis.width && (
        <path
          d={`M${comeX} ${floorY + 0.5}H${axis.width}`}
          strokeDasharray="2 3"
          className={floorStyle({ floor, time: "future" })}
        />
      )}
    </>
  );
};
