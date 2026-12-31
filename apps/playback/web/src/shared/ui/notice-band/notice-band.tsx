import type { ReactNode, Ref } from "react";

import { cn } from "@/shared/lib/cn";
import { type StatusKind, StatusSymbol } from "@/shared/ui/status-mark";

type Notice = {
  id: string;
  kind?: StatusKind;
  text: ReactNode;
  action?: ReactNode;
};

interface NoticeBandProps {
  notices: Notice[];
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

export const NoticeBand = ({ notices, className, ref }: NoticeBandProps) => (
  <div
    ref={ref}
    role="status"
    className={cn(
      "divide-y divide-line rounded-xl border border-line bg-surface",
      className,
    )}
  >
    {notices.map(({ id, kind, text, action }) => (
      <div
        key={id}
        className="flex min-h-8 items-center gap-2 pr-1 pl-3 text-body"
      >
        {kind && <StatusSymbol kind={kind} />}
        <span className="min-w-0 flex-1 py-1 wrap-anywhere">{text}</span>
        {action}
      </div>
    ))}
  </div>
);
