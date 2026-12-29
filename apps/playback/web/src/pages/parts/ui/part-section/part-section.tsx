import type { ReactNode } from "react";

interface PartSectionProps {
  title: string;
  note?: string;
  children: ReactNode;
}

export const PartSection = ({ title, note, children }: PartSectionProps) => (
  <section aria-label={title} className="flex flex-col gap-4">
    <div className="flex items-baseline gap-3 border-b border-line-strong pb-2">
      <h2 className="text-heading text-ink">{title}</h2>
      {note && <p className="text-label text-ink-mute">{note}</p>}
    </div>
    {children}
  </section>
);
