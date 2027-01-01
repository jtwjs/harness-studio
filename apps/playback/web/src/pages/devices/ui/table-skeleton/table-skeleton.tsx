import { Skeleton } from "@/shared/ui/skeleton";

import type { TableColumns } from "../../model/table-columns";

const ROWS = [128, 96, 112, 88];

interface TableSkeletonProps {
  /** 첫 묶음의 이름이다. */
  title: string;
  columns: TableColumns;
  /** 줄의 높이(px)다. */
  rowY: number;
}

export const TableSkeleton = ({
  title,
  columns: { nameX, driftedWord, driftedX, textColumn, counts },
  rowY,
}: TableSkeletonProps) => (
  <div className="shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
    <div className="flex h-9 items-center px-4 text-label font-medium whitespace-nowrap">
      <span className="shrink-0 text-heading text-ink" style={{ width: nameX }}>
        {title}
      </span>
      <span className="flex-1">{driftedWord}</span>
      {textColumn && (
        <span className="shrink-0 pl-6" style={{ width: textColumn.width }}>
          {textColumn.word}
        </span>
      )}
      {counts.map(({ key, word, width }) => (
        <span key={key} className="shrink-0 text-right" style={{ width }}>
          {word}
        </span>
      ))}
    </div>
    {ROWS.map((nameWidth) => (
      <div
        key={nameWidth}
        className="flex items-center border-t border-line px-4"
        style={{ height: rowY }}
      >
        <span className="shrink-0" style={{ width: nameX }}>
          <Skeleton width={nameWidth} />
        </span>
        <span className="shrink-0" style={{ width: driftedX }}>
          <Skeleton width={40} />
        </span>
        <span className="h-2 min-w-0 flex-1 rounded-xs bg-line" />
        {textColumn && (
          <span className="shrink-0 pl-6" style={{ width: textColumn.width }}>
            <Skeleton width={120} />
          </span>
        )}
        {counts.map(({ key, width }) => (
          <span key={key} className="shrink-0 text-right" style={{ width }}>
            <Skeleton width={28} />
          </span>
        ))}
      </div>
    ))}
  </div>
);
