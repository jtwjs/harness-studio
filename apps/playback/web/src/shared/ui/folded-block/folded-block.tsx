import { type ReactNode, useState } from "react";

import { Disclosure } from "@/shared/ui/disclosure";
import { BlockFrame } from "@/shared/ui/text-block";

interface FoldedBlockProps {
  label: string;
  /** 접혀 있어도 보이는 한 줄이다. 경로가 없는 도구면 비운다. */
  summary?: string;
  expandLabel: string;
  collapseLabel: string;
  children: ReactNode;
}

export const FoldedBlock = ({
  label,
  summary,
  expandLabel,
  collapseLabel,
  children,
}: FoldedBlockProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <BlockFrame label={label}>
      {summary && (
        <code className="font-mono text-value wrap-anywhere text-ink">
          {summary}
        </code>
      )}
      <Disclosure
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
        className="h-6 w-auto self-start px-0 text-accent-ink focus-visible:outline-offset-2 enabled:hover:bg-transparent enabled:hover:underline"
      >
        {isExpanded ? collapseLabel : expandLabel}
      </Disclosure>
      {isExpanded && children}
    </BlockFrame>
  );
};
