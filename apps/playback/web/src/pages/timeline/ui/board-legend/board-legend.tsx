import { cn } from "@/shared/lib/cn";

import { STAGE_TONES } from "../../config/stage-tones";
import { MadeSign } from "../made-sign";

const { soft, run, edge } = STAGE_TONES.implement;

export const BoardLegend = () => (
  <div className="hidden shrink-0 items-center gap-6 text-label whitespace-nowrap text-ink-body @one-row:flex">
    <span className="flex items-center gap-2">
      <span
        aria-hidden
        className={cn("relative h-3.5 w-8.5 overflow-hidden rounded-sm", soft)}
      >
        <span className={cn("absolute inset-y-0 left-0 w-3", run)} />
        <span className={cn("absolute inset-0 rounded-sm border", edge)} />
      </span>
      왼쪽은 돈 시간, 오른쪽은 다음 행동까지
    </span>
    <span className="hidden items-center gap-2 @named-counts:flex">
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
      같은 훅에 또 막힘
    </span>
    <span className="hidden items-center gap-2 @named-counts:flex">
      <MadeSign isCommit />
      커밋
    </span>
    <span className="hidden items-center gap-2 @named-counts:flex">
      <MadeSign isCommit={false} />
      PR · 머지
    </span>
  </div>
);
