import type { PeriodResponse } from "@/shared/api";
import { useElementWidth } from "@/shared/model/element-width";

import { tableScale } from "../../model/table-scale";
import { DayTable } from "../day-table";
import { GroupTable } from "../group-table";

interface WorksTableProps {
  period: PeriodResponse;
  selectedWork: string | undefined;
  onWorkPick: (work: string) => void;
}

export const WorksTable = ({
  period,
  selectedWork,
  onWorkPick,
}: WorksTableProps) => {
  const { width, measure } = useElementWidth();
  const Table = period.days === 1 ? DayTable : GroupTable;

  return (
    <Table
      period={period}
      scale={tableScale(period, width)}
      measureRef={measure}
      selectedWork={selectedWork}
      onWorkPick={onWorkPick}
    />
  );
};
