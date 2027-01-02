import { cva } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const TITLE_TAG = { page: "h2", panel: "p", dialog: "p" } as const;

const frameStyle = cva("", {
  variants: {
    place: {
      page: "flex justify-center px-6 py-8",
      panel: "p-4",
      dialog: "flex justify-center py-8",
    },
  },
});

const boxStyle = cva("flex flex-col text-body", {
  variants: {
    place: {
      page: "w-full max-w-110 items-start gap-2",
      panel: "items-start gap-1",
      dialog: "items-center gap-1 text-center",
    },
  },
});

const titleStyle = cva("text-ink", {
  variants: {
    place: {
      page: "text-heading",
      panel: "text-body font-semibold",
      dialog: "text-body font-semibold",
    },
  },
});

interface MessageProps {
  place: keyof typeof TITLE_TAG;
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
  const Title = TITLE_TAG[place];

  return (
    <div role="status" className={cn(frameStyle({ place }), className)}>
      <div className={boxStyle({ place })}>
        <Title className={titleStyle({ place })}>{title}</Title>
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
