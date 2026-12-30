import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

type Stat = {
  name: string;
  value: ReactNode;
  note?: string;
};

interface StatLinesProps {
  stats: Stat[];
  footnotes?: string[];
  className?: string;
}

export const StatLines = ({
  stats,
  footnotes = [],
  className,
}: StatLinesProps) => (
  <div
    className={cn(
      "divide-y divide-line rounded-xl border border-line bg-surface",
      className,
    )}
  >
    <dl className="divide-y divide-line">
      {stats.map(({ name, value, note }) => (
        <div
          key={name}
          className="grid min-h-8 grid-cols-[96px_56px_minmax(0,1fr)] items-center gap-x-3 px-3"
        >
          <dt className="text-label">{name}</dt>
          <dd className="text-right font-mono text-value font-semibold text-ink">
            {value}
          </dd>
          {note && (
            <dd className="font-mono text-value-small text-ink-mute">{note}</dd>
          )}
        </div>
      ))}
    </dl>
    {footnotes.map((footnote) => (
      <p
        key={footnote}
        className="flex min-h-8 items-center px-3 text-label text-ink-mute"
      >
        {footnote}
      </p>
    ))}
  </div>
);
