import { NO_COUNT_WORDS } from "@/entities/day";
import type { SortOrder } from "@/entities/rule";
import type { RuleRow } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import { RAN_COLUMN } from "../../model/hook-columns";
import { quietGroupWords } from "../../model/hook-groups";
import { FoldName } from "../fold-name";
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
      <FoldName
        title="막음 없음"
        count={
          <>
            <span className="font-mono">{formatCount(recorded)}</span>
            {unrecorded > 0 && (
              <>
                {` · ${NO_COUNT_WORDS["no-record"]} `}
                <span className="font-mono">{formatCount(unrecorded)}</span>
              </>
            )}
          </>
        }
        note={spans === "" ? undefined : spans}
        isOpen={isOpen}
        onToggle={onToggle}
      />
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
