import { ChevronRight } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";

import { DEVICE_WORDS } from "@/entities/day";
import type { PeriodWork } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

import type { Device } from "../../config/devices";
import { NAME_COLUMN } from "../../config/name-column";
import { driftReasons } from "../../model/drift-reasons";
import { type RowStep, rowStepOf } from "../../model/row-mover";
import { splitName } from "../../model/split-name";
import type { TableScale } from "../../model/table-scale";
import { workRowId } from "../../model/work-row-id";
import { BlockCount } from "../block-count";
import { RowPlot } from "../row-plot";

const DEVICE_COLORS: Record<Device, string> = {
  hook: "bg-device-hook",
  rule: "bg-device-rule",
};

interface WorkRowProps {
  work: PeriodWork;
  /** 막힘 수다. 기록이 없으면 `null`이다. */
  blocks: number | null;
  scale: TableScale;
  rowY: number;
  /** 어긋난 까닭을 글로 적는지 색 네모로 보이는지다. */
  reasonForm: "words" | "marks";
  /** 일한 때에 테두리를 두른다. */
  isFramed: boolean;
  isSelected: boolean;
  onPick: () => void;
  onMove: (step: RowStep) => void;
}

export const WorkRow = ({
  work,
  blocks,
  scale,
  rowY,
  reasonForm,
  isFramed,
  isSelected,
  onPick,
  onMove,
}: WorkRowProps) => {
  const bars = scale.barsOf(work);
  const reasons = driftReasons(work);
  const { head, tail } = splitName(work.name);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const step = rowStepOf(event.key);
    if (step === undefined) return;

    event.preventDefault();
    onMove(step);
  };

  return (
    <div
      role="row"
      aria-selected={isSelected}
      style={{ height: rowY }}
      className={cn(
        "group relative flex items-center gap-4 border-t border-line pr-1 pl-4 wide:gap-6",
        isSelected
          ? "bg-accent-soft before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent-ink"
          : "hover:bg-surface-raised",
      )}
    >
      <div className={cn("flex shrink-0 items-center gap-2", NAME_COLUMN)}>
        <div
          className={cn(
            "flex min-w-0 flex-1",
            reasonForm === "words"
              ? "flex-col wide:flex-row wide:items-center wide:gap-2"
              : "items-center gap-2",
          )}
        >
          <div role="rowheader" className="flex min-w-0 flex-1">
            <button
              id={workRowId(work.key)}
              type="button"
              title={[work.name, ...reasons.map(({ words }) => words)].join(
                " · ",
              )}
              onClick={onPick}
              onKeyDown={handleKeyDown}
              className="flex min-w-0 cursor-pointer scroll-my-4 items-center gap-1 text-heading text-ink outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-ink"
            >
              <span
                className={cn(
                  "relative flex min-w-0 whitespace-pre",
                  !isSelected && "group-hover:underline",
                )}
              >
                {/* 브라우저의 글자 찾기는 두 조각을 이어 읽지 못한다. inert가 없으면 조각도 따로 찾아져 두 번 걸린다. */}
                <span className="absolute inset-0 overflow-hidden text-transparent">
                  {work.name}
                </span>
                <span
                  inert
                  aria-hidden
                  className="overflow-hidden text-ellipsis"
                >
                  {head}
                </span>
                <span inert aria-hidden className="shrink-0">
                  {tail}
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className="size-3 shrink-0 text-line-control"
              />
            </button>
          </div>
          {reasonForm === "words" ? (
            <ReasonWords work={work} />
          ) : (
            <ReasonMarks work={work}>
              {reasons.map(({ device, words }) => (
                <span
                  key={device}
                  role="img"
                  aria-label={words}
                  className={cn("size-2", DEVICE_COLORS[device])}
                />
              ))}
            </ReasonMarks>
          )}
        </div>
        <BlockCount count={blocks} />
      </div>
      <RowPlot
        bars={bars}
        scale={scale}
        rowY={rowY}
        worked={isFramed ? work : undefined}
      />
    </div>
  );
};

const violationWords = (violations: PeriodWork["violations"]) =>
  violations.length > 0 &&
  `${DEVICE_WORDS.rule} ${formatCount(violations.length)}`;

const ReasonWords = ({
  work: { drifted, violations },
}: Pick<WorkRowProps, "work">) => (
  <div
    role="cell"
    className="flex shrink-0 gap-2 text-label whitespace-nowrap text-ink-body"
  >
    <span className="wide:w-9">{drifted && "어긋남"}</span>
    <span className="wide:min-w-16 wide:text-right">
      {violationWords(violations)}
    </span>
  </div>
);

interface ReasonMarksProps extends Pick<WorkRowProps, "work"> {
  children: ReactNode;
}

const ReasonMarks = ({ work: { violations }, children }: ReasonMarksProps) => (
  <div role="cell" className="flex shrink-0 items-center gap-2">
    <span className="flex w-9 gap-1">{children}</span>
    <span className="hidden min-w-16 text-right text-label whitespace-nowrap text-ink-body wide:inline">
      {violationWords(violations)}
    </span>
  </div>
);
