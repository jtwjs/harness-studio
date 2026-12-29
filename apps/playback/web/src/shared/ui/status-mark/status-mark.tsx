import { cn } from "@/shared/lib/cn";

import { type StatusKind, StatusSymbol } from "./status-symbol";

interface StatusMarkProps {
  kind: StatusKind;
  children: string;
  className?: string;
}

export const StatusMark = ({ kind, children, className }: StatusMarkProps) => (
  <span
    className={cn(
      "inline-flex items-center gap-2 whitespace-nowrap text-ink",
      className,
    )}
  >
    <StatusSymbol kind={kind} />
    {children}
  </span>
);
