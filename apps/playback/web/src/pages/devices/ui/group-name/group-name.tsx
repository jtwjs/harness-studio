import { formatCount } from "@/shared/lib/format-count";

interface GroupNameProps {
  children: string;
  count: number;
  /** 칸의 폭(px)이다. 없으면 글만큼이다. */
  width?: number;
}

export const GroupName = ({ children, count, width }: GroupNameProps) => (
  <div
    role="columnheader"
    className="flex shrink-0 items-center gap-2 whitespace-nowrap"
    style={{ width }}
  >
    <span className="text-heading text-ink">{children}</span>
    <span className="font-mono text-value-small text-ink-mute">
      {formatCount(count)}
    </span>
  </div>
);
