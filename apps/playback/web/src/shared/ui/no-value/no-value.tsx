import { cn } from "@/shared/lib/cn";

interface NoValueProps {
  children: string;
  className?: string;
}

export const NoValue = ({ children, className }: NoValueProps) => (
  <span
    className={cn(
      "border-b border-dashed border-state-none font-sans text-label whitespace-nowrap text-ink-mute",
      className,
    )}
  >
    {children}
  </span>
);
