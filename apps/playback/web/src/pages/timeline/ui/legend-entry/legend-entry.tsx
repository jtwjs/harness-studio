import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { LEGEND_WORDS, type LegendKind } from "../../config/legend";
import { STAGE_TONES } from "../../config/stage-tones";
import { CheckSign } from "../check-sign";
import { MadeSign } from "../made-sign";

const { soft, run, edge } = STAGE_TONES.implement;

/** 24px로 그린 표시가 줄을 높이지 않게 다른 표시와 같은 16px 칸에 둔다. */
const signInLine = (sign: ReactNode) => (
  <span className="flex size-4 shrink-0 items-center justify-center">
    {sign}
  </span>
);

const SIGNS: Record<LegendKind, ReactNode> = {
  length: (
    <span
      aria-hidden
      className={cn("relative h-3.5 w-8.5 overflow-hidden rounded-sm", soft)}
    >
      <span className={cn("absolute inset-y-0 left-0 w-3", run)} />
      <span className={cn("absolute inset-0 rounded-sm border", edge)} />
    </span>
  ),
  again: (
    <svg aria-hidden width={38} height={16}>
      <path d="M8 8H30" strokeWidth={5} className="stroke-ink" />
      <path d="M8 8H30" strokeWidth={3} className="stroke-device-hook" />
      {[8, 30].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={8}
          r={6.5}
          className="fill-device-hook stroke-ink"
        />
      ))}
    </svg>
  ),
  "check-blocked": signInLine(<CheckSign shape="blocked" />),
  "check-passed": signInLine(<CheckSign shape="passed" />),
  "check-skipped": signInLine(<CheckSign shape="skipped" />),
  commit: <MadeSign isCommit />,
  merged: <MadeSign isCommit={false} />,
};

interface LegendEntryProps {
  kind: LegendKind;
  className?: string;
}

export const LegendEntry = ({ kind, className }: LegendEntryProps) => (
  <span className={cn("flex items-center gap-2", className)}>
    {SIGNS[kind]}
    {LEGEND_WORDS[kind]}
  </span>
);
