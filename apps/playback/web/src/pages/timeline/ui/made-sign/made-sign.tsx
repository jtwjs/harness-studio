import { cn } from "@/shared/lib/cn";

const DIAMOND = "M8 3L13 8L8 13L3 8Z";

interface MadeSignProps {
  isCommit: boolean;
}

export const MadeSign = ({ isCommit }: MadeSignProps) => (
  <svg
    aria-hidden
    width={16}
    height={16}
    className="block shrink-0 overflow-visible"
  >
    <path d={DIAMOND} strokeWidth={5} className="fill-surface stroke-surface" />
    <path
      d={DIAMOND}
      strokeWidth={1.5}
      className={cn("stroke-ink", isCommit ? "fill-surface" : "fill-ink")}
    />
  </svg>
);
