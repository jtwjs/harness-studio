import { ChevronRight } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { rowIdOf, type RowStep, rowStepOf } from "../../model/row-mover";

interface DeviceRowProps {
  /** 주소에서 이 줄을 가리키는 값이다. */
  rowKey: string;
  name: string;
  /** 기록에 있는 장치의 이름이다. 아니면 여러 훅을 모은 줄의 이름이다. */
  isNamed: boolean;
  /** 이름의 아랫줄이다. */
  note?: string;
  isSelected: boolean;
  /** 이름 칸의 폭(px)이다. */
  nameX: number;
  /** 줄의 높이(px)다. */
  height: number;
  /** 이름 뒤의 칸들이다. */
  children: ReactNode;
  onPick: () => void;
  onMove: (step: RowStep) => void;
}

export const DeviceRow = ({
  rowKey,
  name,
  isNamed,
  note,
  isSelected,
  nameX,
  height,
  children,
  onPick,
  onMove,
}: DeviceRowProps) => {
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
      className={cn(
        "group relative flex items-center border-t border-line pr-1 pl-4",
        isSelected
          ? "bg-accent-soft before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent-ink"
          : "hover:bg-surface-raised",
      )}
      style={{ height }}
    >
      <div className="flex shrink-0 flex-col pr-1" style={{ width: nameX }}>
        <div role="rowheader" className="flex min-w-0">
          <button
            id={rowIdOf(rowKey)}
            type="button"
            title={name}
            onClick={onPick}
            onKeyDown={handleKeyDown}
            className="flex min-w-0 cursor-pointer scroll-my-4 items-center gap-1 text-heading text-ink outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-ink"
          >
            <span
              className={cn(
                "truncate",
                isNamed && "font-mono",
                !isSelected && "group-hover:underline",
              )}
            >
              {name}
            </span>
            <ChevronRight
              aria-hidden
              className="size-3 shrink-0 text-line-control"
            />
          </button>
        </div>
        {note !== undefined && (
          <div role="cell" className="truncate text-label text-ink-body">
            {note}
          </div>
        )}
      </div>
      {children}
    </div>
  );
};
