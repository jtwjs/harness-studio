import type { ReactNode } from "react";

interface CountCellProps {
  name: string;
  children: ReactNode;
}

/** 상세의 수 하나다. `dl` 안에 둔다. */
export const CountCell = ({ name, children }: CountCellProps) => (
  <div className="flex flex-1 flex-col gap-1">
    <dt className="text-label font-medium whitespace-nowrap">{name}</dt>
    <dd className="flex h-5 items-center whitespace-nowrap">{children}</dd>
  </div>
);
