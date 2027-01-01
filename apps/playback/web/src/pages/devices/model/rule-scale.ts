import type { RulesResponse } from "@/shared/api";

import { type RowScale, rowScale, type RowScaleOptions } from "./row-scale";
import { isJudged, stackViolations, violationBars } from "./violation-bars";

export const ruleScale = (
  { rows, recordedFrom, measured }: RulesResponse,
  options: RowScaleOptions,
): RowScale =>
  rowScale(
    {
      rows: rows.filter(({ kind }) => kind === "rule"),
      readAt: measured.readAt,
      size: { height: 31, floorY: 21, barY: 18 },
      barsOf: (row) => {
        const bars = violationBars({ rows: [row], recordedFrom }, options);

        return {
          counts: bars.map(stackViolations),
          markedIndexes: bars.flatMap((bar, index) =>
            isJudged(bar) ? [index] : [],
          ),
        };
      },
    },
    options,
  );
