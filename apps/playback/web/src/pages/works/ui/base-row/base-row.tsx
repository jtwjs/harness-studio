import type { PeriodResponse } from "@/shared/api";

import { BASE_WORDS } from "../../config/work-groups";
import { totalOf } from "../../model/period-bars";
import type { TableScale } from "../../model/table-scale";
import { BlockCount } from "../block-count";
import { RowPlot } from "../row-plot";

interface BaseRowProps {
  base: PeriodResponse["base"];
  scale: TableScale;
  rowY: number;
}

export const BaseRow = ({ base, scale, rowY }: BaseRowProps) => {
  const bars = scale.barsOf(base);

  return (
    <div
      role="row"
      style={{ height: rowY }}
      className="flex shrink-0 items-center gap-4 border-t border-line px-4 wide:gap-6"
    >
      <div className="flex w-60 shrink-0 items-center gap-2 wide:w-76">
        <span
          role="rowheader"
          className="flex-1 truncate text-body text-ink-mute"
        >
          {BASE_WORDS}
        </span>
        <BlockCount count={totalOf(bars, "hook")} />
      </div>
      <RowPlot bars={bars} scale={scale} rowY={rowY} />
    </div>
  );
};
