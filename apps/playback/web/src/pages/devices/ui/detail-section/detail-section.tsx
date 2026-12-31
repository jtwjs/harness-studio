import type { ReactNode } from "react";

interface DetailSectionProps {
  title: string;
  /** 제목 옆의 자리다. */
  headSlot?: ReactNode;
  children?: ReactNode;
}

export const DetailSection = ({
  title,
  headSlot,
  children,
}: DetailSectionProps) => (
  <section className="border-t border-line px-4 text-label">
    <div className="flex min-h-9 flex-wrap items-center gap-x-2">
      <h3 className="text-heading text-ink">{title}</h3>
      {headSlot}
    </div>
    {children && <div className="pb-3">{children}</div>}
  </section>
);
