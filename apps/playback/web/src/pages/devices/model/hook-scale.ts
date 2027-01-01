import type { RulesResponse } from "@/shared/api";

import { blockBars, stackBlocks } from "./block-bars";
import { type RowScale, rowScale, type RowScaleOptions } from "./row-scale";

export const hookScale = (
  { rows, recordedFrom, measured }: RulesResponse,
  options: RowScaleOptions,
): RowScale =>
  rowScale(
    {
      rows: rows.filter(({ kind }) => kind === "hook"),
      readAt: measured.readAt,
      size: { height: 47, floorY: 42, barY: 38 },
      barsOf: (row) => ({
        counts: blockBars({ rows: [row], recordedFrom }, options).map(
          stackBlocks,
        ),
        markedIndexes: [],
      }),
    },
    options,
  );
