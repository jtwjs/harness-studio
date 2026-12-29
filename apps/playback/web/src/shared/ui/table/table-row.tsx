import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

interface TableRowProps {
  children: ReactNode;
  isSelected?: boolean;
}

export const TableRow = ({ children, isSelected = false }: TableRowProps) => (
  <tr
    className={cn(
      "bg-surface transition-colors last:*:border-b-0",
      isSelected
        ? "bg-accent-soft *:first:before:absolute *:first:before:inset-y-0 *:first:before:left-0 *:first:before:w-0.5 *:first:before:bg-accent"
        : "hover:bg-surface-raised",
    )}
  >
    {children}
  </tr>
);
