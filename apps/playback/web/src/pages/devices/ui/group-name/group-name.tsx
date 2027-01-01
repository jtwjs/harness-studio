import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";

interface GroupNameProps {
  children: string;
  count: number;
  className?: string;
}

export const GroupName = ({ children, count, className }: GroupNameProps) => (
  <div
    role="columnheader"
    className={cn("flex items-center gap-2 whitespace-nowrap", className)}
  >
    <span className="text-heading text-ink">{children}</span>
    <span className="font-mono text-value-small text-ink-mute">
      {formatCount(count)}
    </span>
  </div>
);
