import type { SortOrder } from "@/entities/rule";

import type { TableColumns } from "../../model/table-columns";
import { GroupName } from "../group-name";
import { SortHead } from "../sort-head";

interface TableHeadProps {
  /** 첫 묶음의 이름이다. */
  title: string;
  /** 첫 묶음의 줄의 수다. */
  count: number;
  /** 그래프 칸의 이름이다. 화면에는 안 보인다. */
  plotName: string;
  /** 그래프 칸 위에 적는 글이다. */
  note?: string;
  columns: TableColumns;
  order: SortOrder;
  onSort: (order: SortOrder) => void;
}

/** 첫 묶음의 이름과 칸 머리다. */
export const TableHead = ({
  title,
  count,
  plotName,
  note,
  columns,
  order,
  onSort,
}: TableHeadProps) => (
  <div role="row" className="flex h-9 shrink-0 items-center px-4">
    <GroupName count={count} width={columns.nameX}>
      {title}
    </GroupName>
    <SortHead
      column="drifted"
      order={order}
      width={columns.driftedX}
      onSort={onSort}
    >
      {columns.driftedWord}
    </SortHead>
    <div className="flex min-w-0 flex-1">
      <div role="columnheader">
        <span className="sr-only">{plotName}</span>
      </div>
      {note !== undefined && (
        <span className="truncate pl-4 text-label text-ink-mute">{note}</span>
      )}
    </div>
    {columns.textColumn && (
      <div
        role="columnheader"
        className="shrink-0 pl-6 text-label font-medium"
        style={{ width: columns.textColumn.width }}
      >
        {columns.textColumn.word}
      </div>
    )}
    {columns.counts.map(({ key, word, width }) => (
      <SortHead
        key={key}
        column={key}
        order={order}
        width={width}
        className="justify-end"
        onSort={onSort}
      >
        {word}
      </SortHead>
    ))}
  </div>
);
