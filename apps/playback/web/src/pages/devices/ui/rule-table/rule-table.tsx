import { type ReactNode, useState } from "react";

import { dayAt } from "@/entities/day";
import type { SortOrder } from "@/entities/rule";
import type { PeriodDays, RuleRow, RulesResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";
import { useElementWidth } from "@/shared/model/element-width";
import { useLetterKeys } from "@/shared/model/letter-keys";

import type { RuleLayout } from "../../model/devices-layout";
import { focusedRow, rowMover } from "../../model/row-mover";
import type { RowScale } from "../../model/row-scale";
import {
  RULE_ROW_Y,
  type RuleColumns,
  type RuleCountKey,
} from "../../model/rule-columns";
import {
  firstOpened,
  ruleGroups,
  VIOLATED_TITLE,
} from "../../model/rule-groups";
import { ruleScale } from "../../model/rule-scale";
import {
  driftedBranches,
  fileWords,
  judgedSinceWords,
  judgmentCounts,
  notJudgedWords,
  strengthWords,
  violationRateWords,
} from "../../model/rule-words";
import { useKeptRow } from "../../model/use-kept-row";
import { CountValue } from "../count-value";
import { DeviceRow } from "../device-row";
import { DeviceTable } from "../device-table";
import { FoldName } from "../fold-name";
import { RatioValue } from "../ratio-value";
import { RowPlot } from "../row-plot";
import { TableHead } from "../table-head";

interface RuleTableProps {
  list: RulesResponse;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  layout: RuleLayout;
  order: SortOrder;
  selectedRule: string | undefined;
  onRulePick: (rule: string) => void;
  onSort: (order: SortOrder) => void;
}

export const RuleTable = ({
  list,
  days,
  day,
  layout: { columns, slotMinutes },
  order,
  selectedRule,
  onRulePick,
  onSort,
}: RuleTableProps) => {
  const groups = ruleGroups(list.rows, order);
  const { violated } = groups;
  const [opened, setOpened] = useState(() => firstOpened(groups, selectedRule));
  const { width, measure } = useElementWidth();
  const scale = ruleScale(list, { days, day, slotMinutes, width });
  const isPast = day < dayAt(Date.parse(list.measured.readAt));

  const folded = groups.folded.map((group) => ({
    ...group,
    isOpen: opened.includes(group.key),
  }));
  const rowKeys = [
    ...violated,
    ...folded.flatMap(({ isOpen, rows }) => (isOpen ? rows : [])),
  ].map(({ id }) => id);
  const moveRow = rowMover({
    rowKeys,
    selectedRow: selectedRule,
    onRowPick: onRulePick,
  });
  const currentRule = () => selectedRule ?? focusedRow(rowKeys);
  useLetterKeys({
    KeyJ: () => moveRow(currentRule(), 1),
    KeyK: () => moveRow(currentRule(), -1),
  });
  useKeptRow({ columns, keptRow: currentRule });

  const toggle = (key: (typeof opened)[number]) =>
    setOpened((keys) =>
      keys.includes(key)
        ? keys.filter((other) => other !== key)
        : [...keys, key],
    );

  const ruleRow = (row: RuleRow) => (
    <DeviceRow
      key={row.id}
      rowKey={row.id}
      name={row.id}
      isNamed
      isSelected={row.id === selectedRule}
      nameX={columns.nameX}
      height={RULE_ROW_Y}
      onPick={() => onRulePick(row.id)}
      onMove={(step) => moveRow(row.id, step)}
    >
      <RuleCells
        row={row}
        scale={scale}
        columns={columns}
        notJudged={
          row.group === "not-judged"
            ? notJudgedWords(row, { isPast })
            : undefined
        }
      />
    </DeviceRow>
  );

  return (
    <DeviceTable
      label="규칙"
      columns={columns}
      rowCount={rowKeys.length}
      rowY={RULE_ROW_Y}
      head={
        <TableHead
          title={VIOLATED_TITLE}
          count={violated.length}
          plotName="위반한 때"
          note={strengthWords(list.judgments)}
          columns={columns}
          order={order}
          onSort={onSort}
        />
      }
      plotRef={measure}
    >
      <div role="rowgroup">{violated.map(ruleRow)}</div>
      {folded.map(({ key, title, rows, isOpen }) => (
        <div key={key} role="rowgroup">
          <div
            role="row"
            className="flex h-9 items-center border-t border-line pr-1 pl-4"
          >
            <FoldName
              title={title}
              count={
                <span className="font-mono">{formatCount(rows.length)}</span>
              }
              note={
                key === "never-hit"
                  ? judgedSinceWords(list.recordedFrom)
                  : undefined
              }
              isOpen={isOpen}
              onToggle={() => toggle(key)}
            />
          </div>
          {isOpen && rows.map(ruleRow)}
        </div>
      ))}
    </DeviceTable>
  );
};

interface RuleCellsProps {
  row: RuleRow;
  scale: RowScale;
  columns: RuleColumns;
  /** 판정이 없는 규칙의 글이다. 주면 그래프의 자리에 적고 수의 칸을 비운다. */
  notJudged?: string;
}

const RuleCells = ({ row, scale, columns, notJudged }: RuleCellsProps) => {
  const drifted = driftedBranches(row);
  const isJudged = notJudged === undefined;
  const judged = isJudged ? judgmentCounts(row) : null;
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
          title={row.files.join(", ")}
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
