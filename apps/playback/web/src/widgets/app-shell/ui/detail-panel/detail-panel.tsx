import type { ReactNode } from "react";

import { useDetailFocus } from "../../model/use-detail-focus";
import { useEscapeKey } from "../../model/use-escape-key";

interface DetailPanelProps {
  detailId: string;
  ownerId?: string;
  isCovering: boolean;
  children: ReactNode;
  onClose: () => void;
}

export const DetailPanel = ({
  detailId,
  ownerId,
  isCovering,
  children,
  onClose,
}: DetailPanelProps) => {
  const panelRef = useDetailFocus({ detailId, ownerId, isCovering });
  useEscapeKey(onClose);

  return (
    <aside
      ref={panelRef}
      aria-label="상세"
      role={isCovering ? "dialog" : undefined}
      aria-modal={isCovering || undefined}
      tabIndex={-1}
      className="absolute inset-0 flex shrink-0 animate-fade-in flex-col gap-4 overflow-y-auto border-line-strong bg-surface p-4 focus-inset *:shrink-0 wide:relative wide:w-100 wide:border-l"
    >
      {children}
    </aside>
  );
};
