import { Skeleton } from "@/shared/ui/skeleton";

import type { HookColumns } from "../../model/hook-columns";

const ROWS = [128, 96, 112, 88];

interface HookTableSkeletonProps {
  columns: HookColumns;
}

export const HookTableSkeleton = ({
  columns: { nameX, driftedX, projectX, counts },
}: HookTableSkeletonProps) => (
  <div className="shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
    <div className="flex h-9 items-center px-4 text-label font-medium whitespace-nowrap">
      <span className="shrink-0 text-heading text-ink" style={{ width: nameX }}>
        어긋난 작업 있음
      </span>
      <span className="flex-1">어긋난 작업</span>
      {projectX !== null && (
        <span className="shrink-0 pl-6" style={{ width: projectX }}>
          막은 프로젝트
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
        className="flex h-12 items-center border-t border-line px-4"
      >
        <span className="shrink-0" style={{ width: nameX }}>
          <Skeleton width={nameWidth} />
        </span>
        <span className="shrink-0" style={{ width: driftedX }}>
          <Skeleton width={40} />
        </span>
        <span className="h-2 min-w-0 flex-1 rounded-xs bg-line" />
        {projectX !== null && (
          <span className="shrink-0 pl-6" style={{ width: projectX }}>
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
