import { cn } from "@/shared/lib/cn";
import { LinkButton } from "@/shared/ui/link-button";

interface MoreButtonProps {
  name: string;
  className?: string;
  onMore: () => void;
}

export const MoreButton = ({ name, className, onMore }: MoreButtonProps) => (
  <div
    className={cn("flex h-9 items-center border-t border-line px-3", className)}
  >
    <LinkButton onClick={onMore}>{name}</LinkButton>
  </div>
);
