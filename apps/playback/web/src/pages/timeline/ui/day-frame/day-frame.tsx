import type { ReactNode } from "react";

interface DayFrameProps {
  strip: ReactNode;
  /** `DayRows`나 폭을 다 쓰는 것 하나다. */
  children: ReactNode;
}

export const DayFrame = ({ strip, children }: DayFrameProps) => (
  <div className="@container -mb-3 flex flex-1 flex-col">
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)_--spacing(18)] grid-rows-[auto_auto_1fr] gap-3 @one-row:grid-cols-[minmax(0,--spacing(120))_--spacing(18)_minmax(--spacing(122),1fr)] @one-row:grid-rows-[auto_1fr] @one-row:has-data-long-span:grid-cols-[minmax(0,--spacing(120))_--spacing(18)_minmax(--spacing(148),1fr)] @named-counts:grid-cols-[minmax(0,--spacing(120))_--spacing(30)_minmax(--spacing(122),1fr)] @named-counts:has-data-long-span:grid-cols-[minmax(0,--spacing(120))_--spacing(30)_minmax(--spacing(168),1fr)]">
      {strip}
      {children}
    </div>
  </div>
);

interface DayRowsProps {
  /** 없어도 자리는 남는다. */
  blocks?: ReactNode;
  /** 없어도 자리는 남는다. */
  controls?: ReactNode;
  /** 바닥의 바로 위에 둔다. */
  panel?: ReactNode;
  footer: ReactNode;
  /** 바닥이다. */
  children: ReactNode;
}

export const DayRows = ({
  blocks,
  controls,
  panel,
  footer,
  children,
}: DayRowsProps) => (
  <>
    <div className="flex h-10 items-center justify-end @one-row:justify-start">
      {blocks}
    </div>
    <div className="col-span-full flex h-8 min-w-0 items-center justify-between gap-4 @one-row:col-span-1 @one-row:h-10 @one-row:justify-end">
      {controls}
    </div>
    <div className="col-span-full flex flex-col">
      {panel}
      {children}
    </div>
    <div className="col-span-full -mx-4 flex flex-col gap-x-6 border-t border-line bg-surface px-4 wide:-mx-6 wide:px-6 @one-row:flex-row @one-row:items-center">
      {footer}
    </div>
  </>
);
