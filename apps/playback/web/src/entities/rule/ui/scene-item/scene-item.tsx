import { Play } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { NoValue } from "@/shared/ui/no-value";
import { type StatusKind, StatusMark } from "@/shared/ui/status-mark";

type SceneBlock = {
  time: string;
  pattern: string;
  tool: string;
  order: string;
};

type SceneAfter = {
  /** 직후 결과의 기록이 없으면 `kind`가 `null`이다. */
  kind: StatusKind | null;
  word: string;
  /** 바로 다음에도 막힌 장면에만 있다. */
  next?: { pattern: string; isMissing: boolean };
};

interface SceneItemProps {
  block: SceneBlock;
  after: SceneAfter;
  isOpen: boolean;
  children: ReactNode;
  onToggle: () => void;
}

export const SceneItem = ({
  block,
  after,
  isOpen,
  children,
  onToggle,
}: SceneItemProps) => (
  <div
    className={cn(
      "relative border-b border-line text-dense last:border-b-0",
      isOpen &&
        "before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent",
    )}
  >
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onToggle}
      className="group/scene flex w-full cursor-pointer flex-col gap-1 px-3 py-2 text-left focus-inset transition-colors hover:bg-surface-raised"
    >
      <span className="flex w-full items-center gap-3">
        <Play
          aria-hidden
          className="size-2.5 shrink-0 fill-ink-mute stroke-none transition-transform duration-panel group-aria-expanded/scene:rotate-90"
        />
        <span className="min-w-15 shrink-0 font-mono text-value-small text-ink-mute">
          {block.time}
        </span>
        <span
          title={block.pattern}
          className="min-w-0 truncate font-mono text-value text-ink"
        >
          {block.pattern}
        </span>
        <span
          title={block.tool}
          className="min-w-0 truncate text-label text-ink-mute"
        >
          {block.tool}
        </span>
        <span className="ml-auto shrink-0 text-label">{block.order}</span>
      </span>
      <span className="flex w-full items-center gap-2 pl-23.5">
        <span className="shrink-0 text-label text-ink-mute">직후</span>
        <SceneResult {...after} />
      </span>
    </button>
    {isOpen && (
      <div className="flex flex-col gap-1 pr-3 pb-3 pl-8.5">{children}</div>
    )}
  </div>
);

const SceneResult = ({ kind, word, next }: SceneAfter) => (
  <>
    {kind === null ? (
      <NoValue>{word}</NoValue>
    ) : (
      <StatusMark kind={kind}>{word}</StatusMark>
    )}
    {next?.isMissing && <NoValue>{next.pattern}</NoValue>}
    {next && !next.isMissing && (
      <span
        title={next.pattern}
        className="min-w-0 truncate font-mono text-value text-ink"
      >
        {next.pattern}
      </span>
    )}
  </>
);
