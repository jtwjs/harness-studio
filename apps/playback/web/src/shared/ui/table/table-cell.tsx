import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

interface TableCellProps {
  children?: ReactNode;
  isNumber?: boolean;
  /** 줄의 이름이 놓이는 칸이다. 표가 가로로 움직여도 왼쪽에 남는다. */
  isRowHeader?: boolean;
  /** 묶음 머리의 글에 맞춰 들여 쓴다. */
  isIndented?: boolean;
  /** 문서 규칙의 줄처럼 한 칸이 여러 열을 차지할 때만 준다. */
  colSpan?: number;
}

export const TableCell = ({
  children,
  isNumber = false,
  isRowHeader = false,
  isIndented = false,
  colSpan,
}: TableCellProps) => {
  const Cell = isRowHeader ? "th" : "td";

  return (
    <Cell
      scope={isRowHeader ? "row" : undefined}
      colSpan={colSpan}
      className={cn(
        "h-8 border-b border-line px-2 text-left text-label first:relative wide:px-3",
        isNumber && "text-right font-mono text-value",
        isRowHeader && "sticky left-0 z-1 bg-inherit first:sticky",
        isIndented && "pl-6.5 wide:pl-7.5",
      )}
    >
      {children}
    </Cell>
  );
};
