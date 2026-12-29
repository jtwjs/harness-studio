import { cn } from "@/shared/lib/cn";

interface SkeletonProps {
  width: number;
  className?: string;
}

export const Skeleton = ({ width, className }: SkeletonProps) => (
  <span
    aria-hidden
    style={{ width }}
    className={cn(
      "inline-block h-2.5 max-w-full rounded-sm bg-line align-middle",
      className,
    )}
  />
);
