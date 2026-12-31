import { ChevronRight } from "lucide-react";
import { type Ref, useState } from "react";

import type { PeriodResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";
import { NoValue } from "@/shared/ui/no-value";

import { NO_RECORD } from "../../config/devices";
import {
  BASE_WORDS,
  GROUP_WORDS,
  type WorkGroupKey,
} from "../../config/work-groups";
import { totalOf, workCounts } from "../../model/period-bars";
import { rowMover } from "../../model/row-mover";
import type { TableScale } from "../../model/table-scale";
import {
  countUnrecorded,
  groupWorks,
  type WorkGroup,
} from "../../model/work-groups";
import { TableCard } from "../table-card";
import { WorkRow } from "../work-row";

const ROW_Y = 32;
const FOOT_Y = 36;

const scrollToGroup = (group: HTMLElement | null) => {
  if (group?.parentElement) group.parentElement.scrollTop = group.offsetTop;
};

interface GroupTableProps {
  period: PeriodResponse;
  scale: TableScale;
  measureRef: Ref<HTMLDivElement>;
  selectedWork: string | undefined;
  onWorkPick: (work: string) => void;
}

export const GroupTable = ({
  period: { days, works, base, recordedFrom },
  scale,
  measureRef,
  selectedWork,
  onWorkPick,
}: GroupTableProps) => {
  const groups = groupWorks(works);
  const [openKeys, setOpenKeys] = useState<WorkGroupKey[]>(() =>
    groups
      .filter((group) => group.works.some((work) => work.key === selectedWork))
      .map(({ key }) => key),
  );
  const drifted = groups.filter(({ key }) => key === "drifted");
  const foldable = groups.filter(({ key }) => key !== "drifted");
  const opened = foldable.filter(({ key }) => openKeys.includes(key));
  const shownWorks = [...drifted, ...opened].flatMap((group) => group.works);
  const baseBlocks = totalOf(scale.barsOf(base), "hook");
  const isRecorded = baseBlocks !== null;

  const moveRow = rowMover({ works: shownWorks, selectedWork, onWorkPick });
  const toggle = (key: WorkGroupKey) =>
    setOpenKeys((keys) =>
      keys.includes(key) ? keys.filter((open) => open !== key) : [...keys, key],
    );
  const rowsOf = (group: WorkGroup) =>
    group.works.map((work) => (
      <WorkRow
        key={work.key}
        work={work}
        blocks={workCounts(work, recordedFrom).hook}
        scale={scale}
        rowY={ROW_Y}
        reasonForm="marks"
        isFramed={days !== 30}
        isSelected={work.key === selectedWork}
        onPick={() => onWorkPick(work.key)}
        onMove={(step) => moveRow(work.key, step)}
      />
    ));

  const nameOf = (group: WorkGroup) => (
    <GroupName
      key={group.key}
      group={group}
      unrecorded={countUnrecorded(group, recordedFrom)}
    />
  );

  return (
    <TableCard
      title={drifted.map(nameOf)}
      rowY={ROW_Y}
      rowCount={shownWorks.length}
      footY={FOOT_Y}
      measureRef={measureRef}
      startsAtEnd={days === 30}
      foot={
        <div className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-x-4 border-t border-line px-4">
          {foldable.map((group) => (
            <button
              key={group.key}
              type="button"
              aria-expanded={openKeys.includes(group.key)}
              disabled={group.works.length === 0}
              onClick={() => toggle(group.key)}
              className="group/fold flex h-8 items-center gap-2 rounded-sm text-ink enabled:cursor-pointer"
            >
              <ChevronRight
                aria-hidden
                className="size-4 transition-transform duration-panel group-disabled/fold:text-ink-faint group-aria-expanded/fold:rotate-90"
              />
              <span className="group-enabled/fold:group-hover/fold:underline">
                {nameOf(group)}
              </span>
              <BlocksValue blocks={isRecorded ? group.blocks : null} />
            </button>
          ))}
          <div className="flex items-center gap-2">
            <span className="text-body text-ink-mute">{BASE_WORDS}</span>
            <BlocksValue blocks={baseBlocks} />
          </div>
        </div>
      }
    >
      {drifted.map((group) => (
        <div key={group.key} role="rowgroup">
          {rowsOf(group)}
        </div>
      ))}
      {opened.map((group) => (
        <div key={group.key} ref={scrollToGroup} role="rowgroup">
          <div
            role="row"
            className="flex h-9 items-center border-t border-line pr-1 pl-4"
          >
            <span role="columnheader">{nameOf(group)}</span>
          </div>
          {rowsOf(group)}
        </div>
      ))}
    </TableCard>
  );
};

interface GroupNameProps {
  group: WorkGroup;
  /** 막음 기록이 없어 갈라 세는 작업의 수다. */
  unrecorded: number;
}

const GroupName = ({ group: { key, works }, unrecorded }: GroupNameProps) => (
  <span className="inline-flex items-center gap-2">
    <span className="text-heading text-ink">{GROUP_WORDS[key]}</span>
    <span className="text-label text-ink-mute">
      {`${formatCount(works.length - unrecorded)}개`}
      {unrecorded > 0 && ` · ${NO_RECORD} ${formatCount(unrecorded)}개`}
    </span>
  </span>
);

const BlocksValue = ({ blocks }: { blocks: number | null }) =>
  blocks === null ? (
    <NoValue>{NO_RECORD}</NoValue>
  ) : (
    <span className="font-mono text-value text-ink">{formatCount(blocks)}</span>
  );
