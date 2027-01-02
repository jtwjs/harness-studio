import type { ReactNode } from "react";

interface TotalCellProps {
  name: string;
  /** 수의 밑에 쓰는 글이다. */
  note?: ReactNode;
  children: ReactNode;
}

export const TotalCell = ({ name, note, children }: TotalCellProps) => (
  <div
    role="group"
    aria-label={name}
    className="flex min-w-0 flex-col gap-1 px-4 py-3"
  >
    <p className="text-label font-medium text-ink-body">{name}</p>
    <div className="flex h-7 items-center gap-3">{children}</div>
    <div className="flex h-4 gap-2 text-label whitespace-nowrap text-ink-mute">
      {note}
    </div>
  </div>
);
