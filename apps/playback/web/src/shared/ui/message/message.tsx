import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const LAYOUT = {
  page: {
    Title: "h2",
    frame: "flex justify-center px-6 py-8",
    box: "w-full max-w-110 gap-2 text-body",
    title: "text-heading",
  },
  panel: {
    Title: "p",
    frame: "p-4",
    box: "gap-1 text-body",
    title: "text-body font-semibold",
  },
  dialog: {
    Title: "p",
    frame: "flex justify-center py-8",
    box: "items-center gap-1 text-center text-body",
    title: "text-body font-semibold",
  },
} as const;

interface MessageProps {
  place: keyof typeof LAYOUT;
  title: string;
  lines: ReactNode[];
  action?: ReactNode;
  className?: string;
}

export const Message = ({
  place,
  title,
  lines,
  action,
  className,
}: MessageProps) => {
  const layout = LAYOUT[place];

  return (
    <div role="status" className={cn(layout.frame, className)}>
      <div className={cn("flex flex-col items-start", layout.box)}>
        <layout.Title className={cn("text-ink", layout.title)}>
          {title}
        </layout.Title>
        {lines.map((line, index) => (
          <p key={index} className="wrap-anywhere">
            {line}
          </p>
        ))}
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
};
