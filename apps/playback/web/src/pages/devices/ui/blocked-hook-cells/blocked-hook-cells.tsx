import type { ReactNode } from "react";

import { NO_COUNT_WORDS } from "@/entities/day";
import type { RuleRow } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import type { HookColumns, HookCountKey } from "../../model/hook-columns";
import { projectWords } from "../../model/hook-groups";
import type { RowScale } from "../../model/row-scale";
import { CountValue } from "../count-value";
import { RateValue } from "../rate-value";
import { RatioValue } from "../ratio-value";
import { RowPlot } from "../row-plot";

interface BlockedHookCellsProps {
  row: RuleRow;
  scale: RowScale;
  columns: HookColumns;
  projectNameOf: (project: string) => string;
}

/** 어느 훅인지 모르는 줄은 막음과 돈 횟수만 보인다. */
export const BlockedHookCells = ({
  row,
  scale,
  columns,
  projectNameOf,
}: BlockedHookCellsProps) => {
  const isNamed = row.kind === "hook";
  const valueOf: Record<HookCountKey, ReactNode> = {
    blocked: (
      <>
        {row.guessed > 0 && (
          <span className="text-label text-ink-mute">
            {`추정 ${formatCount(row.guessed)}`}
          </span>
        )}
        <CountValue count={row.blocked} isStrong />
      </>
    ),
    ran: isNamed ? (
      row.ran && <CountValue count={row.ran} />
    ) : (
      <NoValue>{NO_COUNT_WORDS["no-record"]}</NoValue>
    ),
    againInSession: isNamed && <CountValue count={row.againInSession} />,
    blockedRate: isNamed && row.blockedRate && (
      <RateValue rate={row.blockedRate} />
    ),
  };

  return (
    <>
      <div
        role="cell"
        className="flex shrink-0 items-center"
        style={{ width: columns.driftedX }}
      >
        {row.drifted && <RatioValue ratio={row.drifted} />}
      </div>
      {isNamed ? (
        <RowPlot row={row} scale={scale} />
      ) : (
        <div role="cell" className="flex-1" />
      )}
      {columns.textColumn && (
        <div
          role="cell"
          className="shrink-0 truncate pl-6 text-label text-ink-mute"
          style={{ width: columns.textColumn.width }}
        >
          {isNamed && projectWords(row, projectNameOf)}
        </div>
      )}
      {columns.counts.map(({ key, width }) => (
        <div
          key={key}
          role="cell"
          className="flex shrink-0 items-center justify-end gap-2 whitespace-nowrap"
          style={{ width }}
        >
          {valueOf[key]}
        </div>
      ))}
    </>
  );
};
