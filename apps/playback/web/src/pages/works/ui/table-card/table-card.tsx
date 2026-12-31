import type { ReactNode, Ref } from "react";

import { cn } from "@/shared/lib/cn";

import { NAME_COLUMN } from "../../config/name-column";

const HEAD_Y = 36;
const BORDERS_Y = 2;
/** 창이 낮아도 이만큼의 줄은 보인다. 그보다 낮으면 화면이 구른다. */
const LEAST_ROWS = 4;

/** 고른 줄이 있으면 그 줄이 먼저다. */
const scrollToSelected = (scroller: HTMLElement) => {
  const row = scroller.querySelector<HTMLElement>('[aria-selected="true"]');
  if (row) {
    scroller.scrollTop =
      row.offsetTop - (scroller.clientHeight - row.offsetHeight) / 2;
  }

  return row !== null;
};
const placeAtStart = (scroller: HTMLElement | null) => {
  if (scroller) scrollToSelected(scroller);
};
const placeAtEnd = (scroller: HTMLElement | null) => {
  if (scroller && !scrollToSelected(scroller)) {
    scroller.scrollTop = scroller.scrollHeight;
  }
};

interface TableCardProps {
  title: ReactNode;
  rowY: number;
  rowCount: number;
  footY: number;
  /** 그림의 자리다. 모든 줄의 그림이 이 폭을 쓴다. */
  measureRef: Ref<HTMLDivElement>;
  /** 처음에 맨 아랫줄이 보이는 자리에 둔다. */
  startsAtEnd?: boolean;
  /** 구르지 않고 늘 보이는 맨 아랫줄이다. */
  foot: ReactNode;
  children: ReactNode;
}

export const TableCard = ({
  title,
  rowY,
  rowCount,
  footY,
  measureRef,
  startsAtEnd = false,
  foot,
  children,
}: TableCardProps) => (
  <div
    role="table"
    aria-label="작업"
    className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface"
    style={{
      minHeight:
        HEAD_Y + Math.min(rowCount, LEAST_ROWS) * rowY + footY + BORDERS_Y,
    }}
  >
    <div
      role="row"
      className="flex h-9 shrink-0 items-center gap-4 px-4 wide:gap-6"
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-between text-label font-medium",
          NAME_COLUMN,
        )}
      >
        <span role="columnheader" className="flex items-center gap-2">
          {title}
        </span>
        <span role="columnheader">막힘</span>
      </div>
      <div ref={measureRef} role="columnheader" className="min-w-0 flex-1">
        <span className="sr-only">때</span>
      </div>
    </div>
    <div
      ref={startsAtEnd ? placeAtEnd : placeAtStart}
      className="relative steady-scrollbar min-h-0 overflow-y-auto"
    >
      {children}
    </div>
    {foot}
  </div>
);
