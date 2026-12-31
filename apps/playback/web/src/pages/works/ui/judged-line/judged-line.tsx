import { type ReactNode, useState } from "react";

import { formatCount } from "@/shared/lib/format-count";
import { LinkButton } from "@/shared/ui/link-button";

import type { JudgedLineContent } from "../../model/detail-lines";

const FOLDED_RULES = 4;

interface JudgedLineProps {
  line: JudgedLineContent;
  time: ReactNode;
}

export const JudgedLine = ({
  line: { target, rules },
  time,
}: JudgedLineProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const shown = isOpen ? rules : rules.slice(0, FOLDED_RULES);
  const foldedCount = rules.length - shown.length;

  return (
    <li className="grid grid-cols-[auto_1rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 border-b border-line px-4 py-3 text-label">
      {time}
      <svg aria-hidden width={16} height={16} shapeRendering="crispEdges">
        <rect y={2} width={2} height={12} className="fill-device-rule" />
      </svg>
      <span className="flex items-baseline gap-2 whitespace-nowrap">
        <span className="text-heading text-ink">규칙 판정</span>
        <span className="text-ink-mute">{`판정한 대상 ${target}`}</span>
        <span className="ml-auto font-semibold text-ink">
          {`위반 ${formatCount(rules.length)}`}
        </span>
      </span>
      <div className="col-start-3 flex flex-col items-start font-mono text-value-small text-ink">
        {shown.map((rule, index) => (
          <span key={index} className="py-0.5 wrap-anywhere">
            {rule}
          </span>
        ))}
        {foldedCount > 0 && (
          <LinkButton
            onClick={() => setIsOpen(true)}
            className="-ml-1 font-sans"
          >
            {`${formatCount(foldedCount)}개 더`}
          </LinkButton>
        )}
      </div>
    </li>
  );
};
