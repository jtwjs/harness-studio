import { LinkButton } from "@/shared/ui/link-button";

interface MoreButtonProps {
  name: string;
  onMore: () => void;
}

export const MoreButton = ({ name, onMore }: MoreButtonProps) => (
  <div className="flex h-9 items-center border-t border-line px-3">
    <LinkButton onClick={onMore}>{name}</LinkButton>
  </div>
);
