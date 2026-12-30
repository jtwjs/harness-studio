import { formatMoment, STAGE_WORDS } from "@/entities/day";
import type { WorkStagesResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tooltip } from "@/shared/ui/tooltip";

import { STAGE_TONES } from "../../config/stage-tones";
import {
  explainReason,
  listStageReasons,
  type StageReason,
} from "../../model/stage-reasons";

const FRAME = "-mx-4 border-t border-line bg-surface wide:-mx-6";

interface WorkReasonsProps {
  /** 받는 중이면 `null`이다. */
  starts: WorkStagesResponse["starts"] | null;
}

export const WorkReasons = ({ starts }: WorkReasonsProps) => {
  if (starts === null) {
    return (
      <div aria-hidden className={cn(FRAME, "h-22.75 px-3 py-2")}>
        <Skeleton width={200} />
      </div>
    );
  }
  if (starts.length === 0) return null;

  return (
    <section aria-label="할 일과 이유" className={cn(FRAME, "overflow-hidden")}>
      <ul className="-mt-px -ml-px grid grid-cols-[repeat(auto-fit,minmax(--spacing(55),1fr))] wide:grid-cols-[repeat(auto-fit,minmax(--spacing(57),1fr))]">
        {listStageReasons(starts).map((reason) => (
          <Reason key={reason.stage} reason={reason} />
        ))}
      </ul>
    </section>
  );
};

const Reason = ({
  reason: { stage, firstMs, againMs, todo, why },
}: {
  reason: StageReason;
}) => (
  <li className="min-w-0 border-t border-l border-line py-2 pr-1 pl-2 text-label wide:pl-3">
    <p className="flex h-5 items-center gap-1.5 font-semibold text-ink">
      <span
        className={cn(
          "size-2.5 shrink-0 rounded-xs border",
          STAGE_TONES[stage].dot,
        )}
      />
      {STAGE_WORDS[stage]}
    </p>
    <p className="flex h-4.5 items-center gap-1 whitespace-nowrap text-ink-mute wide:gap-2">
      {againMs === null ? (
        <Moment atMs={firstMs} isLatest />
      ) : (
        <>
          <span>
            처음 <Moment atMs={firstMs} />
          </span>
          <span>
            다시 <Moment atMs={againMs} isLatest />
          </span>
        </>
      )}
    </p>
    <Line name="할 일" text={todo} className="font-medium text-ink" />
    <Line name="이유" text={why} className="text-ink-body" />
  </li>
);

const Moment = ({
  atMs,
  isLatest = false,
}: {
  atMs: number;
  isLatest?: boolean;
}) => (
  <span className={cn("font-mono text-value-small", isLatest && "text-ink")}>
    {formatMoment(atMs)}
  </span>
);

const Line = ({
  name,
  text,
  className,
}: {
  name: string;
  text: string;
  className: string;
}) => (
  <p className="flex h-4.5 items-center gap-1">
    <span className="w-7 shrink-0 text-ink-mute">{name}</span>
    <Tooltip
      side="top"
      content={
        <p className="max-w-80 wrap-anywhere text-ink">{explainReason(text)}</p>
      }
    >
      <span className={cn("truncate", className)}>{text}</span>
    </Tooltip>
  </p>
);
