import type { ReactNode } from "react";

import { DEVICE_WORDS, UNKNOWN_WORK_WORD } from "@/entities/day";
import type { DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import {
  countDay,
  countUnknownWork,
  countViolations,
} from "../../model/count-day";

interface DeviceCountsProps {
  day: DayResponse;
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
}

export const DeviceCounts = ({
  day: { actions, violations },
  workKey,
}: DeviceCountsProps) => {
  const unknownWork = countUnknownWork(violations);

  return (
    <div className="flex shrink-0 items-center gap-3">
      <DeviceCount
        name={DEVICE_WORDS.hook}
        sign={
          <circle cx={8} cy={8} r={6} className="fill-device-hook stroke-ink" />
        }
        inDay={countDay(actions, null).blocks}
        inWork={workKey === null ? null : countDay(actions, workKey).blocks}
      />
      <DeviceCount
        name={DEVICE_WORDS.rule}
        note={
          unknownWork > 0 ? `${UNKNOWN_WORK_WORD} ${unknownWork}` : undefined
        }
        sign={
          <path
            d="M8 1.5L14.5 13H1.5Z"
            strokeLinejoin="round"
            className="fill-device-rule stroke-ink"
          />
        }
        inDay={countViolations(violations, null)}
        inWork={workKey === null ? null : countViolations(violations, workKey)}
      />
    </div>
  );
};

interface DeviceCountProps {
  name: string;
  note?: string;
  /** 16px 칸에 그리는 장치의 표시다. */
  sign: ReactNode;
  inDay: number;
  /** 모든 작업을 골랐으면 `null`이다. */
  inWork: number | null;
}

const DeviceCount = ({ name, note, sign, inDay, inWork }: DeviceCountProps) => (
  <Tooltip
    side="bottom"
    content={
      <>
        <p>{name}</p>
        {note && <p>{note}</p>}
      </>
    }
  >
    <div
      role="group"
      tabIndex={0}
      aria-label={name}
      className="flex shrink-0 items-center gap-1 rounded-sm"
    >
      <svg aria-hidden width={16} height={16}>
        {sign}
      </svg>
      <span className="hidden text-label whitespace-nowrap text-ink-body @named-counts:inline">
        {name}
      </span>
      <span className="font-mono text-value whitespace-nowrap">
        <span
          className={cn(
            (inWork ?? inDay) === 0
              ? "text-ink-mute"
              : "font-semibold text-ink",
          )}
        >
          {inWork ?? inDay}
        </span>
        {inWork !== null && (
          <span className="text-value-small text-ink-mute">{`/${inDay}`}</span>
        )}
      </span>
    </div>
  </Tooltip>
);
