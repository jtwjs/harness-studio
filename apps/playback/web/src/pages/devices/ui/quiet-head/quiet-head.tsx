import { ChevronRight } from "lucide-react";

import { NO_COUNT_WORDS } from "@/entities/day";
import type { SortOrder } from "@/entities/rule";
import type { RuleRow } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import { RAN_COLUMN } from "../../model/hook-columns";
import { quietGroupWords } from "../../model/hook-groups";
import { SortHead } from "../sort-head";

interface QuietHeadProps {
  quiet: RuleRow[];
  isOpen: boolean;
  order: SortOrder;
  className?: string;
  onToggle: () => void;
  onSort: (order: SortOrder) => void;
}

export const QuietHead = ({
  quiet,
  isOpen,
  order,
  className,
  onToggle,
  onSort,
}: QuietHeadProps) => {
  const { recorded, unrecorded, spans } = quietGroupWords(quiet);

  return (
    <div
      role="row"
      className={cn(
        "flex h-9 shrink-0 items-center justify-between",
        className,
      )}
    >
      <div role="columnheader" className="min-w-0">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          className="group/fold flex h-8 max-w-full cursor-pointer items-center gap-2 rounded-sm whitespace-nowrap"
        >
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-ink-mute transition-transform duration-panel group-aria-expanded/fold:rotate-90"
          />
          <span className="text-heading text-ink group-hover/fold:underline">
            막음 없음
          </span>
          <span className="text-label text-ink-mute">
            <span className="font-mono">{formatCount(recorded)}</span>
            {unrecorded > 0 && (
              <>
                {` · ${NO_COUNT_WORDS["no-record"]} `}
                <span className="font-mono">{formatCount(unrecorded)}</span>
              </>
            )}
          </span>
          {spans !== "" && (
            <span className="truncate text-label text-ink-mute">{spans}</span>
          )}
        </button>
      </div>
      {isOpen && (
        <SortHead
          column={RAN_COLUMN.key}
          order={order}
          width={RAN_COLUMN.width}
          className="justify-end"
          onSort={onSort}
        >
          {RAN_COLUMN.word}
        </SortHead>
      )}
    </div>
  );
};
