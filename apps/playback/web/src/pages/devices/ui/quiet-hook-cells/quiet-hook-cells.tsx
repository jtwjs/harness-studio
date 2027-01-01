import type { RuleRow } from "@/shared/api";

import { RAN_COLUMN } from "../../model/hook-columns";
import type { HookScale } from "../../model/hook-scale";
import { CountValue } from "../count-value";
import { HookPlot } from "../hook-plot";

interface QuietHookCellsProps {
  row: RuleRow;
  scale: HookScale;
  /** 그래프 뒤에 적는 글이다. 좁아서 이름의 아랫줄에 적었으면 없다. */
  facts?: string[];
  /** 그래프 뒤의 폭(px)이다. 위의 줄들과 그래프의 끝을 맞춘다. */
  tailX: number;
}

export const QuietHookCells = ({
  row,
  scale,
  facts,
  tailX,
}: QuietHookCellsProps) => (
  <>
    <HookPlot row={row} scale={scale} />
    <div className="flex shrink-0 items-center gap-4" style={{ width: tailX }}>
      {facts && (
        <div
          role="cell"
          className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-4 pl-6 text-label text-ink-body"
        >
          {facts.map((fact) => (
            <span key={fact} className="last:not-first:text-ink-mute">
              {fact}
            </span>
          ))}
        </div>
      )}
      <div
        role="cell"
        className="ml-auto flex justify-end"
        style={{ width: RAN_COLUMN.width }}
      >
        {row.ran && <CountValue count={row.ran} isStrong />}
      </div>
    </div>
  </>
);
