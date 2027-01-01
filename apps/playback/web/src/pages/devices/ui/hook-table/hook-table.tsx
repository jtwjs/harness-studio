import { useState } from "react";

import { dayAt } from "@/entities/day";
import type { SortOrder } from "@/entities/rule";
import type { PeriodDays, RuleRow, RulesResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { useElementWidth } from "@/shared/model/element-width";
import { useLetterKeys } from "@/shared/model/letter-keys";
import { useIsWideWindow } from "@/shared/model/wide-window";
import type { Project } from "@/widgets/app-shell";

import { slotMinutesOf } from "../../model/block-bars";
import { LEAD_WIDTH, NAME_WIDTH, tailWidth } from "../../model/hook-columns";
import {
  hasNeverRun,
  hookGroups,
  projectNameIn,
  quietWords,
} from "../../model/hook-groups";
import { hookKeyOf, hookNameOf } from "../../model/hook-key";
import {
  focusedHook,
  hookRowMover,
  type RowStep,
} from "../../model/hook-row-mover";
import { hookScale } from "../../model/hook-scale";
import { BlockedHead } from "../blocked-head";
import { BlockedHookCells } from "../blocked-hook-cells";
import { GroupName } from "../group-name";
import { HookRow } from "../hook-row";
import { QuietHead } from "../quiet-head";
import { QuietHookCells } from "../quiet-hook-cells";

const HEAD_Y = 36;
const ROW_Y = 48;
const BORDERS_Y = 2;
/** 창이 낮아도 이만큼의 줄은 보인다. 그보다 낮으면 화면이 구른다. */
const LEAST_ROWS = 4;
const NEVER_RUN = "아예 돌지 않았다";

const scrollToSelected = (scroller: HTMLElement | null) => {
  const row = scroller?.querySelector<HTMLElement>('[aria-selected="true"]');
  if (scroller && row) {
    scroller.scrollTop =
      row.offsetTop - (scroller.clientHeight - row.offsetHeight) / 2;
  }
};

interface HookTableProps {
  list: RulesResponse;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  projects: Project[];
  hasProjects: boolean;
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
  hasProjects: isHarnessList,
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
  const isNarrow = !useIsWideWindow();
  const hasProjects = isHarnessList && !isNarrow;
  const tail = tailWidth({ isNarrow, hasProjects });
  const slotMinutes = slotMinutesOf(days, {
    isNarrow: isNarrow || selectedHook !== undefined,
  });
  const scale = hookScale(list, { days, day, slotMinutes, width });
  const isPast = day < dayAt(Date.parse(list.measured.readAt));

  const shownRows = [
    ...drifted,
    ...notDrifted,
    ...(isQuietOpen ? quiet : []),
    ...unnamed,
  ];
  const shownHooks = shownRows.flatMap((row) => hookKeyOf(row) ?? []);
  const moveRow = hookRowMover({
    hooks: shownHooks,
    selectedHook,
    onHookPick,
  });
  const currentHook = () => selectedHook ?? focusedHook(shownHooks);
  useLetterKeys({
    KeyJ: () => moveRow(currentHook(), 1),
    KeyK: () => moveRow(currentHook(), -1),
  });
  const projectNameOf = (project: string) => projectNameIn(projects, project);

  const rowPropsOf = (row: RuleRow) => {
    const hook = hookKeyOf(row) ?? row.id;

    return {
      hook,
      name: hookNameOf(row),
      isNamed: row.kind === "hook",
      isSelected: hook === selectedHook,
      onPick: () => onHookPick(hook),
      onMove: (step: RowStep) => moveRow(hook, step),
    };
  };
  const blockedRow = (row: RuleRow) => (
    <HookRow
      key={`${row.kind} ${row.id}`}
      {...rowPropsOf(row)}
      nameWidth={NAME_WIDTH}
    >
      <BlockedHookCells
        row={row}
        scale={scale}
        isNarrow={isNarrow}
        hasProjects={hasProjects}
        projectNameOf={projectNameOf}
      />
    </HookRow>
  );
  const quietRow = (row: RuleRow) => {
    const words = quietWords(row, { isPast });
    const facts = hasNeverRun(row) ? [words, NEVER_RUN] : [words];

    return (
      <HookRow
        key={row.id}
        {...rowPropsOf(row)}
        note={isNarrow ? facts.join(" · ") : undefined}
        nameWidth={LEAD_WIDTH}
      >
        <QuietHookCells
          row={row}
          scale={scale}
          facts={isNarrow ? undefined : facts}
          tailWidth={tail}
        />
      </HookRow>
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
    <div
      role="table"
      aria-label="훅"
      className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface"
      style={{
        minHeight:
          HEAD_Y + Math.min(shownRows.length, LEAST_ROWS) * ROW_Y + BORDERS_Y,
      }}
    >
      {isQuietOnly ? (
        quietHead("px-4")
      ) : (
        <BlockedHead
          count={drifted.length}
          isNarrow={isNarrow}
          hasProjects={hasProjects}
          order={order}
          onSort={onSort}
        />
      )}
      <div aria-hidden className="flex shrink-0 px-4">
        <div className={cn("shrink-0", LEAD_WIDTH)} />
        <div ref={measure} className="min-w-0 flex-1" />
        <div className={cn("shrink-0", tail)} />
      </div>
      <div
        ref={scrollToSelected}
        className="relative steady-scrollbar min-h-0 [scrollbar-gutter:stable] overflow-y-auto"
      >
        {!isQuietOnly && (
          <>
            <div role="rowgroup">{drifted.map(blockedRow)}</div>
            <div role="rowgroup">
              <div
                role="row"
                className="flex h-9 items-center border-t border-line pr-1 pl-4"
              >
                <GroupName count={notDrifted.length}>
                  어긋난 작업 없음
                </GroupName>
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
      </div>
    </div>
  );
};
