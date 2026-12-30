import { ArrowDown, ArrowUp } from "lucide-react";

import { cn } from "@/shared/lib/cn";

const ARROWS = { descending: ArrowDown, ascending: ArrowUp };

interface SortHeaderProps {
  children: string;
  sort: keyof typeof ARROWS | null;
  isNumber?: boolean;
  /** 줄의 이름이 놓이는 열이다. 표가 가로로 움직여도 왼쪽에 남는다. */
  isRowHeader?: boolean;
  onSort: () => void;
}

export const SortHeader = ({
  children,
  sort,
  isNumber = false,
  isRowHeader = false,
  onSort,
}: SortHeaderProps) => {
  const Arrow = sort && ARROWS[sort];

  return (
    <th
      scope="col"
      aria-sort={sort ?? undefined}
      className={cn(
        "h-8 border-b border-line p-0 text-left",
        isNumber && "text-right",
        isRowHeader && "sticky left-0 z-1 bg-surface",
      )}
    >
      <button
        type="button"
        onClick={onSort}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1 px-2 text-label font-medium whitespace-nowrap text-ink-mute focus-inset transition-colors hover:bg-surface-raised wide:px-3",
          sort && "text-ink",
        )}
      >
        {children}
        {Arrow && <Arrow aria-hidden className="size-3" />}
      </button>
    </th>
  );
};
