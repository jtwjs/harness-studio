import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import type { BoardMade } from "../../model/board-made";
import { MadeSign } from "../made-sign";

const HIT = 24;

interface MadeMarkProps {
  made: BoardMade;
  onSelect: (call: string) => void;
}

export const MadeMark = ({ made, onSelect }: MadeMarkProps) => {
  const { call, words, name, count, isCommit, isSelected, x, y } = made;

  return (
    <Tooltip side="top" content={words}>
      <button
        type="button"
        aria-label={words}
        aria-current={isSelected || undefined}
        data-keep-shape
        tabIndex={-1}
        onClick={() => onSelect(call)}
        className={cn(
          "absolute flex size-6 origin-center cursor-pointer items-center justify-center rounded-full -outline-offset-2",
          isSelected
            ? "outline-2 outline-accent-ink"
            : "hover:outline-1 hover:outline-ink",
        )}
        style={{ left: x - HIT / 2, top: y - HIT / 2 }}
      >
        {name && <SideText className="right-5">{name}</SideText>}
        <MadeSign isCommit={isCommit} />
        {count > 1 && <SideText className="left-5">{count}</SideText>}
      </button>
    </Tooltip>
  );
};

/** 밑의 네모를 누를 수 있게 누르는 자리에 넣지 않는다. */
const SideText = ({
  className,
  children,
}: {
  className: string;
  children: string | number;
}) => (
  <span
    className={cn(
      "pointer-events-none absolute rounded-xs bg-surface px-0.5 text-label font-semibold whitespace-nowrap text-ink",
      className,
    )}
  >
    {children}
  </span>
);
