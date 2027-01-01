import type { ReactNode } from "react";

import type { RuleRow } from "@/shared/api";

import type { RowScale } from "../../model/row-scale";
import type { RuleColumns, RuleCountKey } from "../../model/rule-columns";
import {
  driftedWorks,
  fileWords,
  violationRateWords,
} from "../../model/rule-words";
import { CountValue } from "../count-value";
import { RatioValue } from "../ratio-value";
import { RowPlot } from "../row-plot";

interface RuleCellsProps {
  row: RuleRow;
  scale: RowScale;
  columns: RuleColumns;
  /** 판정이 없는 규칙의 글이다. 주면 그래프의 자리에 적고 수의 칸을 비운다. */
  notJudged?: string;
}

export const RuleCells = ({
  row,
  scale,
  columns,
  notJudged,
}: RuleCellsProps) => {
  const { judgments, files } = row;
  const drifted = driftedWorks(row);
  const isJudged = notJudged === undefined;
  const judged =
    isJudged && judgments !== null && "violated" in judgments
      ? judgments
      : null;
  const valueOf: Record<RuleCountKey, ReactNode> = {
    violated: judged && (
      <CountValue count={{ value: judged.violated }} isStrong />
    ),
    kept: judged && <CountValue count={{ value: judged.kept }} />,
    notApplicable: judged && (
      <CountValue count={{ value: judged.notApplicable }} />
    ),
    violationRate: judged && (
      <span className="font-mono text-value text-ink">
        {violationRateWords(row)}
      </span>
    ),
  };

  return (
    <>
      <div
        role="cell"
        className="flex shrink-0 items-center"
        style={{ width: columns.driftedX }}
      >
        {isJudged && drifted && <RatioValue ratio={drifted} />}
      </div>
      {isJudged ? (
        <RowPlot row={row} scale={scale} />
      ) : (
        <div
          role="cell"
          className="min-w-0 flex-1 truncate text-label text-ink-body"
        >
          {notJudged}
        </div>
      )}
      {columns.textColumn && (
        <div
          role="cell"
          title={files.join(", ")}
          className="shrink-0 truncate pl-6 text-label text-ink-mute"
          style={{ width: columns.textColumn.width }}
        >
          {fileWords(row)}
        </div>
      )}
      {columns.counts.map(({ key, width }) => (
        <div
          key={key}
          role="cell"
          className="flex shrink-0 items-center justify-end whitespace-nowrap"
          style={{ width }}
        >
          {valueOf[key]}
        </div>
      ))}
    </>
  );
};
