import type { Ref } from "react";

import type { PeriodResponse } from "@/shared/api";

import { workCounts } from "../../model/period-bars";
import { rowMover } from "../../model/row-mover";
import type { TableScale } from "../../model/table-scale";
import { BaseRow } from "../base-row";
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
