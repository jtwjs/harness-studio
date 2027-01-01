import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

interface FoldNameProps {
  title: string;
  /** 이름 뒤의 수다. */
  count: ReactNode;
  /** 수 뒤의 글이다. 자리가 좁으면 줄인다. */
  note?: string;
  isOpen: boolean;
  onToggle: () => void;
}

/** 누르면 펴고 접는 묶음의 이름이다. */
export const FoldName = ({
  title,
  count,
  note,
  isOpen,
  onToggle,
}: FoldNameProps) => (
  <div role="columnheader" className="min-w-0">
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onToggle}
      className="group/fold flex h-8 max-w-full cursor-pointer items-center gap-2 rounded-sm whitespace-nowrap"
    >
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-ink-mute transition-transform duration-panel group-aria-expanded/fold:rotate-90"
      />
      <span className="text-heading text-ink group-hover/fold:underline">
        {title}
      </span>
      <span className="text-label text-ink-mute">{count}</span>
      {note !== undefined && (
        <span className="truncate text-label text-ink-mute">{note}</span>
      )}
    </button>
  </div>
);
