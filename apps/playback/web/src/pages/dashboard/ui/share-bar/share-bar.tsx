import { cn } from "@/shared/lib/cn";

interface ShareBarProps {
  /** 0부터 1까지다. */
  share: number;
  /** 채운 쪽의 색이다. */
  fillClassName: string;
  className?: string;
}

/** 같은 값을 글로도 쓰는 자리에 둔다. */
export const ShareBar = ({
  share,
  fillClassName,
  className,
}: ShareBarProps) => (
  <div
    aria-hidden
    className={cn("h-2 overflow-hidden rounded-xs bg-base-none", className)}
  >
    <div
      className={cn("h-full", fillClassName)}
      style={{ width: `${share * 100}%` }}
    />
  </div>
);
