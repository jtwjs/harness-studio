import type { ReactNode } from "react";

import { useDetailFocus } from "../../model/use-detail-focus";
import { useEscapeKey } from "../../model/use-escape-key";

interface DetailPanelProps {
  detailId: string;
  isCovering: boolean;
  children: ReactNode;
  onClose: () => void;
}

export const DetailPanel = ({
  detailId,
  isCovering,
  children,
  onClose,
}: DetailPanelProps) => {
  const panelRef = useDetailFocus({ detailId, isCovering });
  useEscapeKey(onClose);

  return (
    <aside
      ref={panelRef}
      aria-label="상세"
      role={isCovering ? "dialog" : undefined}
      aria-modal={isCovering || undefined}
      tabIndex={-1}
      className="absolute inset-y-0 right-0 flex w-110 max-w-full shrink-0 animate-fade-in flex-col gap-4 overflow-y-auto border-l border-line-strong bg-canvas p-4 focus-inset *:shrink-0 wide:relative wide:border-line"
    >
      {children}
    </aside>
  );
};
