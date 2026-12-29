import { Fragment, type ReactNode, useState } from "react";

import { NoValue } from "@/shared/ui/no-value";
import {
  GroupRow,
  RowButton,
  SortHeader,
  Table,
  TableCell,
  TableRow,
} from "@/shared/ui/table";
import { TrendBars } from "@/shared/ui/trend-bars";

import {
  type DocRow,
  type HookRow,
  RULE_COLUMN_WIDTHS,
  RULE_COLUMNS,
  RULE_GROUPS,
  RULE_TABLE_MIN_WIDTH,
} from "../../config/rule-samples";

interface RuleTableProps {
  selectedName: string | null;
  onSelect: (name: string) => void;
}

const ignore = () => {};

export const RuleTable = ({ selectedName, onSelect }: RuleTableProps) => {
  const [closedIds, setClosedIds] = useState<string[]>([]);

  const toggleGroup = (id: string) =>
    setClosedIds((ids) =>
      ids.includes(id) ? ids.filter((closed) => closed !== id) : [...ids, id],
    );

  return (
    <Table
      label="규칙"
      columnWidths={RULE_COLUMN_WIDTHS}
      minWidth={RULE_TABLE_MIN_WIDTH}
      head={RULE_COLUMNS.map((column, index) => (
        <SortHeader
          key={column}
          sort={column === "차단" ? "descending" : null}
          isRowHeader={index === 0}
          isNumber={index > 1}
          onSort={ignore}
        >
          {column}
        </SortHeader>
      ))}
    >
      {RULE_GROUPS.map(({ id, rows, ...group }) => {
        const isOpen = !closedIds.includes(id);

        return (
          <Fragment key={id}>
            <GroupRow
              {...group}
              columnCount={RULE_COLUMNS.length}
              isOpen={isOpen}
              onToggle={() => toggleGroup(id)}
            />
            {isOpen &&
              rows.map((row) => {
                const isSelected = row.name === selectedName;

                return (
                  <TableRow key={row.name} isSelected={isSelected}>
                    <TableCell isRowHeader isIndented>
                      <RowButton
                        isSelected={isSelected}
                        onClick={() => onSelect(row.name)}
                      >
                        {row.name}
                      </RowButton>
                    </TableCell>
                    {row.type === "hook" ? (
                      <HookCells row={row} />
                    ) : (
                      <DocCells row={row} />
                    )}
                  </TableRow>
                );
              })}
          </Fragment>
        );
      })}
    </Table>
  );
};

const HookCells = ({ row }: { row: HookRow }) => (
  <>
    <TableCell>훅</TableCell>
    <TableCell isNumber>
      <div className="flex items-center justify-end gap-2">
        <TrendBars
          days={row.trend}
          step={4}
          label={`최근 30일 차단 ${row.blocks}회`}
        />
        <span className="min-w-9 text-ink">{row.blocks}</span>
      </div>
    </TableCell>
    <TableCell isNumber>
      <span className="text-ink">{row.runs}</span>
      <span className="inline-block w-13 text-ink">{row.rate}</span>
    </TableCell>
    <TableCell isNumber>
      <span className="text-ink">{row.again}</span>
    </TableCell>
    <TableCell isNumber>
      <span className="text-ink">{row.sessions}</span>
    </TableCell>
  </>
);

const DocCells = ({ row: { judged } }: { row: DocRow }) => (
  <>
    <TableCell>문서 규칙</TableCell>
    <TableCell isNumber colSpan={4}>
      {judged ? (
        <div className="flex items-baseline justify-end gap-4">
          <Count name="어김">{judged.broken}</Count>
          <Count name="지킴">{judged.kept}</Count>
          <Count name="위반율">
            <span className="inline-block min-w-10">{judged.rate}</span>
          </Count>
        </div>
      ) : (
        <NoValue>기록 없음</NoValue>
      )}
    </TableCell>
  </>
);

const Count = ({ name, children }: { name: string; children: ReactNode }) => (
  <span className="flex items-baseline gap-1 text-ink">
    <span className="font-sans text-label text-ink-mute">{name}</span>
    {children}
  </span>
);
