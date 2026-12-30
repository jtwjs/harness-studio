import { ChevronDown } from "lucide-react";

import { formatClock, formatMoment } from "@/entities/day";
import { RadioMenu } from "@/shared/ui/menu";

import type { TimeSpan } from "../../lib/time-scale";
import type { DayWork } from "../../model/day-works";
import { ALL_WORKS } from "../../model/timeline-search";

const ALL_WORKS_NAME = "모든 작업";
const HALF =
  "flex h-full items-center px-2 focus-inset transition-colors hover:bg-surface-raised";

const clockRange = ({ startMs, endMs }: TimeSpan) =>
  `${formatClock(startMs)} – ${formatClock(endMs)}`;

const momentRange = ({ startMs, endMs }: TimeSpan) =>
  `${formatMoment(startMs)} – ${formatMoment(endMs)}`;

interface WorkPickerProps {
  works: DayWork[];
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
  /** 고른 작업이 여러 날에 걸치면 그 처음과 끝이다. */
  longSpan: TimeSpan | undefined;
  onPick: (workKey: string | null) => void;
  onFit: (span: TimeSpan) => void;
}

export const WorkPicker = ({
  works,
  workKey,
  longSpan,
  onPick,
  onFit,
}: WorkPickerProps) => {
  const picked = works.find(({ key }) => key === workKey);
  const span = picked?.span;
  const name = picked?.name ?? ALL_WORKS_NAME;

  return (
    <div
      data-long-span={longSpan ? "" : undefined}
      className="flex h-8 min-w-0 items-center rounded-lg border border-line-control bg-surface"
    >
      <RadioMenu
        trigger={
          <button
            type="button"
            aria-label={`작업 고르기. 지금 ${name}`}
            className={`${HALF} min-w-0 cursor-pointer gap-1.5 rounded-l-lg`}
          >
            <span className="shrink-0 text-label text-ink-mute">작업</span>
            <span title={name} className="truncate text-heading text-ink">
              {name}
            </span>
            <ChevronDown className="size-4 shrink-0 stroke-[1.5] text-ink-body" />
          </button>
        }
        items={[
          {
            id: ALL_WORKS,
            content: <span className="text-ink">{ALL_WORKS_NAME}</span>,
          },
          ...works.map((work) => ({
            id: work.key,
            content: <WorkRow work={work} />,
          })),
        ]}
        selected={workKey ?? ALL_WORKS}
        onSelect={(id) => onPick(id === ALL_WORKS ? null : id)}
      />
      <span className="h-full border-l border-line" />
      {span ? (
        <button
          type="button"
          aria-label="이 작업의 때에 맞춤"
          onClick={() => onFit(span)}
          className={`${HALF} shrink-0 cursor-pointer rounded-r-lg font-mono text-value-small whitespace-nowrap text-ink`}
        >
          {longSpan ? momentRange(longSpan) : clockRange(span)}
        </button>
      ) : (
        <span className="shrink-0 px-2 text-label text-ink">
          {`${works.length}개`}
        </span>
      )}
    </div>
  );
};

const WorkRow = ({
  work: { name, span, isDrifted, isSession },
}: {
  work: DayWork;
}) => (
  <>
    <span className="max-w-80 min-w-0 flex-1 truncate text-ink">{name}</span>
    {isSession && <span className="text-label text-ink-mute">세션</span>}
    {isDrifted && (
      <span className="text-label font-semibold text-ink">어긋남</span>
    )}
    {span && (
      <span className="shrink-0 font-mono text-value-small text-ink-mute">
        {clockRange(span)}
      </span>
    )}
  </>
);
