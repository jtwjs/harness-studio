import type { ComponentProps, ReactNode } from "react";

import type { Device } from "@/entities/day";
import { useRetryPlace } from "@/shared/model/retry-focus";
import { Skeleton } from "@/shared/ui/skeleton";

import { HOOK_ROW_Y } from "../../model/hook-columns";
import { DRIFTED_TITLE } from "../../model/hook-groups";
import { RULE_ROW_Y } from "../../model/rule-columns";
import { VIOLATED_TITLE } from "../../model/rule-groups";
import type { TableColumns } from "../../model/table-columns";
import { BlockSummary } from "../block-summary";

const FIRST_GROUPS: Record<Device, { title: string; rowY: number }> = {
  hook: { title: DRIFTED_TITLE, rowY: HOOK_ROW_Y },
  rule: { title: VIOLATED_TITLE, rowY: RULE_ROW_Y },
};

interface DevicesFrameProps {
  /** 받는 중인 것이다. 주면 뼈대가 본문을 대신한다. */
  loading?: Omit<ComponentProps<typeof BlockSummary>, "received">;
  children?: ReactNode;
}

export const DevicesFrame = ({ loading, children }: DevicesFrameProps) => {
  const isLoading = loading !== undefined;
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="장치의 목록"
      aria-busy={isLoading}
      className="flex min-h-0 flex-1 flex-col gap-4 pb-2 outline-none"
    >
      {loading ? (
        <>
          <BlockSummary {...loading} received={null} />
          <TableSkeleton
            {...FIRST_GROUPS[loading.layout.device]}
            columns={loading.layout.columns}
          />
        </>
      ) : (
        children
      )}
    </section>
  );
};

const SKELETON_ROWS = [128, 96, 112, 88];

interface TableSkeletonProps {
  /** 첫 묶음의 이름이다. */
  title: string;
  columns: TableColumns;
  /** 줄의 높이(px)다. */
  rowY: number;
}

const TableSkeleton = ({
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
    {SKELETON_ROWS.map((nameWidth) => (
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
