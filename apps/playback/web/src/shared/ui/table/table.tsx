import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

interface TableProps {
  label: string;
  /** 열마다의 너비(px)다. `null`인 열이 남는 너비를 갖는다. */
  columnWidths: (number | null)[];
  /** 이보다 좁은 자리에서는 표가 가로로 움직인다(px). */
  minWidth: number;
  head: ReactNode;
  children: ReactNode;
  className?: string;
}

export const Table = ({
  label,
  columnWidths,
  minWidth,
  head,
  children,
  className,
}: TableProps) => (
  <div
    className={cn(
      "@container overflow-x-auto rounded-xl border border-line bg-surface",
      className,
    )}
  >
    <table
      aria-label={label}
      style={{ minWidth }}
      className="w-full table-fixed border-separate border-spacing-0"
    >
      <colgroup>
        {columnWidths.map((width, index) => (
          <col key={index} style={width === null ? undefined : { width }} />
        ))}
      </colgroup>
      <thead>
        <tr>{head}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
