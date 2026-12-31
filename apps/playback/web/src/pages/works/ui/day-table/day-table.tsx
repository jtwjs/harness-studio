import type { Ref } from "react";

import type { PeriodResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";

import { NAME_COLUMN } from "../../config/name-column";
import { BASE_WORDS } from "../../config/work-groups";
import { totalOf, workCounts } from "../../model/period-bars";
import { rowMover } from "../../model/row-mover";
import type { TableScale } from "../../model/table-scale";
import { BlockCount } from "../block-count";
import { RowPlot } from "../row-plot";
import { TableCard } from "../table-card";
import { WorkRow } from "../work-row";

const ROW_Y = 48;
const CROWDED_ROW_Y = 40;
const ROOMY_ROWS = 12;

interface DayTableProps {
  period: PeriodResponse;
  scale: TableScale;
  measureRef: Ref<HTMLDivElement>;
  selectedWork: string | undefined;
  onWorkPick: (work: string) => void;
}

export const DayTable = ({
  period: { works, base, recordedFrom },
  scale,
  measureRef,
  selectedWork,
  onWorkPick,
}: DayTableProps) => {
  const rowY = works.length > ROOMY_ROWS ? CROWDED_ROW_Y : ROW_Y;
  const moveRow = rowMover({ works, selectedWork, onWorkPick });

  return (
    <TableCard
      title="작업"
      rowY={rowY}
      rowCount={works.length}
      footY={rowY}
      measureRef={measureRef}
      foot={<BaseRow base={base} scale={scale} rowY={rowY} />}
    >
      {works.map((work) => (
        <WorkRow
          key={work.key}
          work={work}
          blocks={workCounts(work, recordedFrom).hook}
          scale={scale}
          rowY={rowY}
          reasonForm="words"
          isFramed
          isSelected={work.key === selectedWork}
          onPick={() => onWorkPick(work.key)}
          onMove={(step) => moveRow(work.key, step)}
        />
      ))}
    </TableCard>
  );
};

interface BaseRowProps {
  base: PeriodResponse["base"];
  scale: TableScale;
  rowY: number;
}

const BaseRow = ({ base, scale, rowY }: BaseRowProps) => {
  const bars = scale.barsOf(base);

  return (
    <div
      role="row"
      style={{ height: rowY }}
      className="flex shrink-0 items-center gap-4 border-t border-line px-4 wide:gap-6"
    >
      <div className={cn("flex shrink-0 items-center gap-2", NAME_COLUMN)}>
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
