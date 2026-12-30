import type { ReactNode } from "react";

import { STAGE_WORDS } from "@/entities/day";

const LANES = [
  "지시",
  STAGE_WORDS.design,
  STAGE_WORDS.plan,
  STAGE_WORDS.implement,
  STAGE_WORDS.review,
  STAGE_WORDS.retro,
  STAGE_WORDS["wrap-up"],
  STAGE_WORDS.unknown,
];

interface StageLanesProps {
  isLoading?: boolean;
  children?: ReactNode;
}

export const StageLanes = ({ isLoading, children }: StageLanesProps) => (
  <section
    aria-label="타임라인"
    aria-busy={isLoading}
    className="flex min-h-80 flex-1 border-y border-line bg-surface"
  >
    <ul className="flex w-38 shrink-0 flex-col divide-y divide-line border-r border-line">
      {LANES.map((lane) => (
        <li
          key={lane}
          className="flex flex-1 items-center px-3 text-label text-ink-body"
        >
          {lane}
        </li>
      ))}
    </ul>
    <div className="flex min-w-0 flex-1 items-center justify-center">
      {children}
    </div>
  </section>
);
