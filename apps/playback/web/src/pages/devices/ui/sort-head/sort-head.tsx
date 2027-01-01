import { ArrowDown, ArrowUp } from "lucide-react";

import type { SortColumn, SortOrder } from "@/entities/rule";
import { cn } from "@/shared/lib/cn";

import { nextOrder } from "../../model/hook-columns";

const SORTS = {
  asc: { Arrow: ArrowUp, words: "ascending" },
  desc: { Arrow: ArrowDown, words: "descending" },
} as const;

interface SortHeadProps {
  children: string;
  column: SortColumn;
  order: SortOrder;
  /** 칸의 폭(px)이다. */
  width: number;
  className?: string;
  onSort: (order: SortOrder) => void;
}

export const SortHead = ({
  children,
  column,
  order,
  width,
  className,
  onSort,
}: SortHeadProps) => {
  const sort = order.column === column ? SORTS[order.direction] : undefined;

  return (
    <div
      role="columnheader"
      aria-sort={sort?.words}
      className={cn("flex shrink-0", className)}
      style={{ width }}
    >
      <button
        type="button"
        onClick={() => onSort(nextOrder(order, column))}
        className={cn(
          "flex h-8 cursor-pointer items-center gap-0.5 rounded-sm text-label font-medium whitespace-nowrap hover:underline",
          sort && "text-ink",
        )}
      >
        {children}
        {sort && <sort.Arrow aria-hidden className="size-3" />}
      </button>
    </div>
  );
};
