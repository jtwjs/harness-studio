import { useState } from "react";

import { dayAt } from "@/entities/day";
import type { SortOrder } from "@/entities/rule";
import type { PeriodDays, RuleRow, RulesResponse } from "@/shared/api";
import { useElementWidth } from "@/shared/model/element-width";
import { useLetterKeys } from "@/shared/model/letter-keys";
import type { Project } from "@/widgets/app-shell";

import type { HookLayout } from "../../model/devices-layout";
import { HOOK_ROW_Y } from "../../model/hook-columns";
import {
  DRIFTED_TITLE,
  hasNeverRun,
  hookGroups,
  projectNameIn,
  quietWords,
} from "../../model/hook-groups";
import { hookKeyOf, hookNameOf } from "../../model/hook-key";
import { hookScale } from "../../model/hook-scale";
import { focusedRow, rowMover, type RowStep } from "../../model/row-mover";
import { useKeptRow } from "../../model/use-kept-row";
import { BlockedHookCells } from "../blocked-hook-cells";
import { DeviceRow } from "../device-row";
import { DeviceTable } from "../device-table";
import { GroupName } from "../group-name";
import { QuietHead } from "../quiet-head";
import { QuietHookCells } from "../quiet-hook-cells";
import { TableHead } from "../table-head";

const NEVER_RUN = "아예 돌지 않았다";

interface HookTableProps {
  list: RulesResponse;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  projects: Project[];
  layout: HookLayout;
  order: SortOrder;
  selectedHook: string | undefined;
  onHookPick: (hook: string) => void;
  onSort: (order: SortOrder) => void;
}

export const HookTable = ({
  list,
  days,
  day,
  projects,
  layout: { columns, slotMinutes },
  order,
  selectedHook,
  onHookPick,
  onSort,
}: HookTableProps) => {
  const { drifted, notDrifted, quiet, unnamed } = hookGroups(list.rows, order);
  const isQuietOnly = drifted.length + notDrifted.length === 0;
  const [isQuietOpen, setIsQuietOpen] = useState(
    () => isQuietOnly || quiet.some((row) => hookKeyOf(row) === selectedHook),
  );
  const { width, measure } = useElementWidth();
  const scale = hookScale(list, { days, day, slotMinutes, width });
  const isPast = day < dayAt(Date.parse(list.measured.readAt));

  const shownRows = [
    ...drifted,
    ...notDrifted,
    ...(isQuietOpen ? quiet : []),
    ...unnamed,
  ];
  const rowKeys = shownRows.flatMap((row) => hookKeyOf(row) ?? []);
  const moveRow = rowMover({
    rowKeys,
    selectedRow: selectedHook,
    onRowPick: onHookPick,
  });
  const currentHook = () => selectedHook ?? focusedRow(rowKeys);
  useLetterKeys({
    KeyJ: () => moveRow(currentHook(), 1),
    KeyK: () => moveRow(currentHook(), -1),
  });
  useKeptRow({ columns, keptRow: currentHook });
  const projectNameOf = (project: string) => projectNameIn(projects, project);

  const rowPropsOf = (row: RuleRow) => {
    const hook = hookKeyOf(row) ?? row.id;

    return {
      rowKey: hook,
      name: hookNameOf(row),
      isNamed: row.kind === "hook",
      isSelected: hook === selectedHook,
      height: HOOK_ROW_Y,
      onPick: () => onHookPick(hook),
      onMove: (step: RowStep) => moveRow(hook, step),
    };
  };
  const blockedRow = (row: RuleRow) => (
    <DeviceRow
      key={`${row.kind} ${row.id}`}
      {...rowPropsOf(row)}
      nameX={columns.nameX}
    >
      <BlockedHookCells
        row={row}
        scale={scale}
        columns={columns}
        projectNameOf={projectNameOf}
      />
    </DeviceRow>
  );
  const quietRow = (row: RuleRow) => {
    const words = quietWords(row, { isPast });
    const facts = hasNeverRun(row) ? [words, NEVER_RUN] : [words];

    return (
      <DeviceRow
        key={row.id}
        {...rowPropsOf(row)}
        note={columns.isNarrow ? facts.join(" · ") : undefined}
        nameX={columns.leadX}
      >
        <QuietHookCells
          row={row}
          scale={scale}
          facts={columns.isNarrow ? undefined : facts}
          tailX={columns.tailX}
        />
      </DeviceRow>
    );
  };

  const quietHead = (className: string) => (
    <QuietHead
      quiet={quiet}
      isOpen={isQuietOpen}
      order={order}
      className={className}
      onToggle={() => setIsQuietOpen((isOpen) => !isOpen)}
      onSort={onSort}
    />
  );

  return (
    <DeviceTable
      label="훅"
      columns={columns}
      rowCount={shownRows.length}
      rowY={HOOK_ROW_Y}
      head={
        isQuietOnly ? (
          quietHead("px-4")
        ) : (
          <TableHead
            title={DRIFTED_TITLE}
            count={drifted.length}
            plotName="막은 때"
            columns={columns}
            order={order}
            onSort={onSort}
          />
        )
      }
      plotRef={measure}
    >
      {!isQuietOnly && (
        <>
          <div role="rowgroup">{drifted.map(blockedRow)}</div>
          <div role="rowgroup">
            <div
              role="row"
              className="flex h-9 items-center border-t border-line pr-1 pl-4"
            >
              <GroupName count={notDrifted.length}>어긋난 작업 없음</GroupName>
            </div>
            {notDrifted.map(blockedRow)}
          </div>
        </>
      )}
      <div role="rowgroup">
        {!isQuietOnly && quietHead("border-t border-line pr-1 pl-4")}
        {isQuietOpen && quiet.map(quietRow)}
      </div>
      <div role="rowgroup">{unnamed.map(blockedRow)}</div>
    </DeviceTable>
  );
};
