import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import type { RunLineContent } from "../../model/detail-lines";

const TICK_X = 4;
const MOST_TICKS = 4;

interface RunLineProps {
  line: RunLineContent;
  time: ReactNode;
}

export const RunLine = ({ line, time }: RunLineProps) => (
  <li className="grid grid-cols-[auto_1rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 border-b border-line px-4 py-3 text-label">
    {time}
    <svg aria-hidden width={16} height={16} shapeRendering="crispEdges">
      {Array.from({ length: Math.min(line.count, MOST_TICKS) }, (_, index) => (
        <rect
          key={index}
          x={index * TICK_X}
          y={2}
          width={2}
          height={12}
          className="fill-device-hook"
        />
      ))}
    </svg>
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="font-mono text-value font-semibold wrap-anywhere text-ink">
        {line.hook}
      </span>
      <span className="text-ink-mute">{line.note}</span>
    </span>
    <span className="col-start-3 flex flex-wrap gap-x-2">
      {line.blocks.map(({ words, isAgain }, index) => (
        <span key={index} className="flex gap-2">
          <span className={cn(isAgain && "font-semibold text-ink")}>
            {words}
          </span>
          <span className="text-ink-mute">→</span>
        </span>
      ))}
      <span>{line.end}</span>
    </span>
  </li>
);
