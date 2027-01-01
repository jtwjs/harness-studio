import { cva } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { Skeleton } from "@/shared/ui/skeleton";

const LOADING_ROWS = [40, 24, 88, 24];

interface TailCountsProps {
  title: string;
  /** 제목 옆에 붙는 글이다. */
  note?: string;
  /** 받는 중이면 `null`이다. */
  items: { key: string; word: string; count: number }[] | null;
  /** `items`가 비었을 때의 글이다. */
  empty?: ReactNode;
  /** 그래프의 오른쪽에 설 때의 폭(px)이다. 그래프 아래에 쌓으면 없다. */
  width?: number;
}

export const TailCounts = ({
  title,
  note,
  items,
  empty,
  width,
}: TailCountsProps) => (
  <div
    role="group"
    aria-label={title}
    className={cn(
      "flex min-w-0 shrink-0 flex-col gap-1 text-label",
      width !== undefined && "pl-6",
    )}
    style={{ width }}
  >
    <p className="flex h-5 items-center gap-1 font-medium">
      <span>{title}</span>
      {note !== undefined && <span>{note}</span>}
    </p>
    {items === null &&
      LOADING_ROWS.map((rowX, index) => (
        <div key={index} className="flex h-5 items-center">
          <Skeleton width={rowX} />
        </div>
      ))}
    {items?.length === 0 && (
      <p className="flex h-5 items-center text-ink-mute">{empty}</p>
    )}
    {items !== null && items.length > 0 && (
      <CountList title={title} items={items} />
    )}
  </div>
);

const countStyle = cva("w-14 shrink-0 text-right font-mono text-value-small", {
  variants: {
    isZero: { true: "text-ink-mute", false: "font-semibold text-ink" },
  },
});

interface CountListProps extends Pick<TailCountsProps, "title"> {
  items: NonNullable<TailCountsProps["items"]>;
}

const CountList = ({ title, items }: CountListProps) => {
  const most = Math.max(...items.map(({ count }) => count));

  return (
    <ul aria-label={title}>
      {items.map(({ key, word, count }) => (
        <li key={key} className="flex h-5 items-center gap-2">
          <span className="w-24 shrink-0 whitespace-nowrap text-ink-body">
            {word}
          </span>
          <span aria-hidden className="min-w-0 flex-1">
            {count > 0 && (
              <span
                className="block h-2 min-w-0.5 bg-ink"
                style={{ width: `${(count / most) * 100}%` }}
              />
            )}
          </span>
          <span className={cn(countStyle({ isZero: count === 0 }))}>
            {formatCount(count)}
          </span>
        </li>
      ))}
    </ul>
  );
};
