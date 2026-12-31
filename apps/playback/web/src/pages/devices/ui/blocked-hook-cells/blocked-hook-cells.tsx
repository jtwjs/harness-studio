import type { ReactNode } from "react";

import { NO_COUNT_WORDS } from "@/entities/day";
import { formatBlockedRate, type SortColumn } from "@/entities/rule";
import type { Ratio, RuleRow } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import { countColumns, DRIFTED_WIDTH } from "../../model/hook-columns";
import { projectWords } from "../../model/hook-groups";
import type { HookScale } from "../../model/hook-scale";
import { CountValue } from "../count-value";
import { HookPlot } from "../hook-plot";
import { NoRecordBar } from "../no-record-bar";

interface BlockedHookCellsProps {
  row: RuleRow;
  scale: HookScale;
  isNarrow: boolean;
  hasProjects: boolean;
  projectNameOf: (project: string) => string;
}

/** 어느 훅인지 모르는 줄은 막음과 돈 횟수만 보인다. */
export const BlockedHookCells = ({
  row,
  scale,
  isNarrow,
  hasProjects,
  projectNameOf,
}: BlockedHookCellsProps) => {
  const isNamed = row.kind === "hook";
  const valueOf: Record<Exclude<SortColumn, "drifted">, ReactNode> = {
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
        className={cn("flex shrink-0 items-center", DRIFTED_WIDTH)}
      >
        {row.drifted && <DriftedValue drifted={row.drifted} />}
      </div>
      {isNamed ? (
        <HookPlot row={row} scale={scale} />
      ) : (
        <div role="cell" className="flex-1" />
      )}
      {hasProjects && (
        <div
          role="cell"
          className="w-44 shrink-0 truncate pl-6 text-label text-ink-mute"
        >
          {isNamed && projectWords(row, projectNameOf)}
        </div>
      )}
      {countColumns(isNarrow).map(({ key, width }) => (
        <div
          key={key}
          role="cell"
          className={cn(
            "flex shrink-0 items-center justify-end gap-2 whitespace-nowrap",
            width,
          )}
        >
          {valueOf[key]}
        </div>
      ))}
    </>
  );
};

const DriftedValue = ({ drifted }: { drifted: Ratio }) => {
  if ("none" in drifted) {
    return drifted.none === "no-record" ? (
      <NoRecordBar className="w-10" />
    ) : (
      <NoValue>{NO_COUNT_WORDS[drifted.none]}</NoValue>
    );
  }

  return (
    <span className="font-mono text-value-small whitespace-nowrap text-ink-mute">
      <span
        className={cn(
          "text-value",
          drifted.part > 0 && "font-semibold text-ink",
        )}
      >
        {formatCount(drifted.part)}
      </span>
      {`/${formatCount(drifted.whole)}`}
    </span>
  );
};

const RateValue = ({ rate }: { rate: Ratio }) => {
  if ("none" in rate) {
    return rate.none === "no-record" ? (
      <NoRecordBar className="w-9" />
    ) : (
      <NoValue>{NO_COUNT_WORDS[rate.none]}</NoValue>
    );
  }

  return (
    <span className="font-mono text-value text-ink">
      {formatBlockedRate(rate)}
    </span>
  );
};
