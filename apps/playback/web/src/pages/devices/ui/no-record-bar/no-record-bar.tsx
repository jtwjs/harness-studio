import { NO_COUNT_WORDS } from "@/entities/day";
import { cn } from "@/shared/lib/cn";

interface NoRecordBarProps {
  /** 값이 놓일 폭이다. */
  className: string;
}

export const NoRecordBar = ({ className }: NoRecordBarProps) => (
  <span
    role="img"
    aria-label={NO_COUNT_WORDS["no-record"]}
    title={NO_COUNT_WORDS["no-record"]}
    className={cn("block h-2 rounded-xs bg-base-none", className)}
  />
);
