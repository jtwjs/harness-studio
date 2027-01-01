import type { SortOrder } from "@/entities/rule";

import type { HookColumns } from "../../model/hook-columns";
import { GroupName } from "../group-name";
import { SortHead } from "../sort-head";

interface BlockedHeadProps {
  /** 어긋난 작업이 있는 훅의 수다. */
  count: number;
  columns: HookColumns;
  order: SortOrder;
  onSort: (order: SortOrder) => void;
}

/** 첫 묶음의 이름과 막음이 있는 줄들의 칸 머리다. */
export const BlockedHead = ({
  count,
  columns,
  order,
  onSort,
}: BlockedHeadProps) => (
  <div role="row" className="flex h-9 shrink-0 items-center px-4">
    <GroupName count={count} width={columns.nameX}>
      어긋난 작업 있음
    </GroupName>
    <SortHead
      column="drifted"
      order={order}
      width={columns.driftedX}
      onSort={onSort}
    >
      어긋난 작업
    </SortHead>
    <div role="columnheader" className="min-w-0 flex-1">
      <span className="sr-only">막은 때</span>
    </div>
    {columns.projectX !== null && (
      <div
        role="columnheader"
        className="shrink-0 pl-6 text-label font-medium"
        style={{ width: columns.projectX }}
      >
        막은 프로젝트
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
