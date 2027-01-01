import type { ReactNode, Ref } from "react";

import type { TableColumns } from "../../model/table-columns";

const HEAD_Y = 36;
const BORDERS_Y = 2;
/** 창이 낮아도 이만큼의 줄은 보인다. 그보다 낮으면 화면이 구른다. */
const LEAST_ROWS = 4;

const scrollToSelected = (scroller: HTMLElement | null) => {
  const row = scroller?.querySelector<HTMLElement>('[aria-selected="true"]');
  if (scroller && row) {
    scroller.scrollTop =
      row.offsetTop - (scroller.clientHeight - row.offsetHeight) / 2;
  }
};

interface DeviceTableProps {
  label: string;
  columns: TableColumns;
  /** 지금 보이는 줄의 수다. */
  rowCount: number;
  /** 줄의 높이(px)다. */
  rowY: number;
  /** 구르지 않는 머리다. */
  head: ReactNode;
  /** 그래프의 폭을 잴 자리에 붙인다. */
  plotRef: Ref<HTMLDivElement>;
  /** 구르는 줄들이다. */
  children: ReactNode;
}

export const DeviceTable = ({
  label,
  columns,
  rowCount,
  rowY,
  head,
  plotRef,
  children,
}: DeviceTableProps) => (
  <div
    role="table"
    aria-label={label}
    className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface"
    style={{
      minHeight: HEAD_Y + Math.min(rowCount, LEAST_ROWS) * rowY + BORDERS_Y,
    }}
  >
    {head}
    <div aria-hidden className="flex shrink-0 px-4">
      <div className="shrink-0" style={{ width: columns.leadX }} />
      <div ref={plotRef} className="min-w-0 flex-1" />
      <div className="shrink-0" style={{ width: columns.tailX }} />
    </div>
    <div
      ref={scrollToSelected}
      className="relative steady-scrollbar min-h-0 [scrollbar-gutter:stable] overflow-y-auto"
    >
      {children}
    </div>
  </div>
);
