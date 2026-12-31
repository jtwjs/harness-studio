import { cn } from "@/shared/lib/cn";
import { useIsWideWindow } from "@/shared/model/wide-window";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  countColumns,
  DRIFTED_WIDTH,
  NAME_WIDTH,
} from "../../model/hook-columns";

const ROWS = [128, 96, 112, 88];

interface HookTableSkeletonProps {
  hasProjects: boolean;
}

export const HookTableSkeleton = ({
  hasProjects: isHarnessList,
}: HookTableSkeletonProps) => {
  const isNarrow = !useIsWideWindow();
  const hasProjects = isHarnessList && !isNarrow;
  const columns = countColumns(isNarrow);

  return (
    <div className="shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex h-9 items-center px-4 text-label font-medium whitespace-nowrap">
        <span className={cn("shrink-0 text-heading text-ink", NAME_WIDTH)}>
          어긋난 작업 있음
        </span>
        <span className="flex-1">어긋난 작업</span>
        {hasProjects && (
          <span className="w-44 shrink-0 pl-6">막은 프로젝트</span>
        )}
        {columns.map(({ key, word, width }) => (
          <span key={key} className={cn("shrink-0 text-right", width)}>
            {word}
          </span>
        ))}
      </div>
      {ROWS.map((nameWidth) => (
        <div
          key={nameWidth}
          className="flex h-12 items-center border-t border-line px-4"
        >
          <span className={cn("shrink-0", NAME_WIDTH)}>
            <Skeleton width={nameWidth} />
          </span>
          <span className={cn("shrink-0", DRIFTED_WIDTH)}>
            <Skeleton width={40} />
          </span>
          <span className="h-2 min-w-0 flex-1 rounded-xs bg-line" />
          {hasProjects && (
            <span className="w-44 shrink-0 pl-6">
              <Skeleton width={120} />
            </span>
          )}
          {columns.map(({ key, width }) => (
            <span key={key} className={cn("shrink-0 text-right", width)}>
              <Skeleton width={28} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};
