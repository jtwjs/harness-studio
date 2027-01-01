import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatClock, formatMoment, shortDay } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

import type { BoardSeam } from "../../model/board-seams";
import type { NextDay } from "../../model/work-days";

const SIDES = {
  before: { Icon: ChevronLeft, words: "에서 이어짐", edge: "border-r" },
  after: { Icon: ChevronRight, words: "에 이어짐", edge: "border-l" },
} as const;

interface DaySeamProps {
  seam: BoardSeam;
  onOpen: (next: NextDay) => void;
}

export const DaySeam = ({
  seam: { next, x, widthX, isVisible },
  onOpen,
}: DaySeamProps) => {
  const { Icon, words, edge } = SIDES[next.side];

  return (
    <button
      type="button"
      aria-label={`${formatMoment(next.atMs)} ${words}`}
      // 화면 밖의 칸에 초점이 가면 어디에 있는지 보이지 않는다.
      tabIndex={isVisible ? 0 : -1}
      onClick={() => onOpen(next)}
      className={cn(
        "group absolute inset-y-0 flex cursor-pointer flex-col justify-center border-line-control bg-surface-raised focus-inset",
        edge,
      )}
      style={{ left: x, width: widthX }}
    >
      <span
        data-keep-shape
        className="sticky inset-y-2 flex origin-center flex-col items-center text-label text-ink"
      >
        <Icon aria-hidden className="size-4 stroke-[1.5]" />
        <span className="font-mono text-value-small font-semibold">
          {shortDay(next.day)}
        </span>
        <span className="font-mono text-value-small font-semibold">
          {formatClock(next.atMs)}
        </span>
        <span className="decoration-1 underline-offset-3 group-hover:underline">
          {words}
        </span>
      </span>
    </button>
  );
};
