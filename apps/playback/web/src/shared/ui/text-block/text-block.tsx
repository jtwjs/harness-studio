import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { foldLines } from "@/shared/lib/fold-lines";
import { LinkButton } from "@/shared/ui/link-button";

import { BlockFrame } from "./block-frame";

const VISIBLE_LINES = 8;

interface TextBlockProps {
  label?: string;
  text: string;
  /** 문장이면 화면 글꼴, 명령 · 파일 내용 · 경로면 고정폭이다. */
  isProse?: boolean;
  cutNote?: string;
  expandLabel: (restCount: number) => string;
  collapseLabel: string;
  className?: string;
}

export const TextBlock = ({
  label,
  text,
  isProse = false,
  cutNote,
  expandLabel,
  collapseLabel,
  className,
}: TextBlockProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { head, restCount } = foldLines(text, VISIBLE_LINES);
  const isFoldable = restCount > 0;
  const isWhole = isExpanded || !isFoldable;
  const Text = isProse ? "p" : "code";

  return (
    <div className={cn("flex flex-col items-stretch gap-1", className)}>
      <BlockFrame label={label}>
        <Text
          className={cn(
            "block wrap-anywhere whitespace-pre-wrap",
            isProse ? "text-dense" : "font-mono text-value text-ink",
          )}
        >
          {isWhole ? text : head}
        </Text>
        {isWhole && cutNote && (
          <p className="text-label text-ink-mute">{cutNote}</p>
        )}
      </BlockFrame>
      {isFoldable && (
        <LinkButton
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
          className="self-start"
        >
          {isExpanded ? collapseLabel : expandLabel(restCount)}
        </LinkButton>
      )}
    </div>
  );
};
