import type { ComponentProps, ReactNode } from "react";

import type { DayResponse } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { Tooltip } from "@/shared/ui/tooltip";

import { countDay, countViolations } from "../../model/count-day";

interface DeviceCountsProps {
  day: DayResponse;
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
}

export const DeviceCounts = ({
  day: { actions, violations },
  workKey,
}: DeviceCountsProps) => {
  const unknownWork = violations.filter(({ work }) => work === null).length;
  const violationCount = (
    <DeviceCount
      name="규칙 위반"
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
  );

  return (
    <div className="flex shrink-0 items-center gap-3">
      <DeviceCount
        name="훅 막음"
        sign={
          <circle cx={8} cy={8} r={6} className="fill-device-hook stroke-ink" />
        }
        inDay={countDay(actions, null).blocks}
        inWork={workKey === null ? null : countDay(actions, workKey).blocks}
      />
      {unknownWork > 0 ? (
        <Tooltip side="bottom" content={`작업을 모르는 위반 ${unknownWork}`}>
          {violationCount}
        </Tooltip>
      ) : (
        violationCount
      )}
    </div>
  );
};

/** 남은 속성은 풍선이 주는 `ref`와 이벤트다. */
interface DeviceCountProps extends ComponentProps<"div"> {
  name: string;
  /** 16px 칸에 그리는 장치의 표시다. */
  sign: ReactNode;
  inDay: number;
  /** 모든 작업을 골랐으면 `null`이다. */
  inWork: number | null;
}

const DeviceCount = ({
  name,
  sign,
  inDay,
  inWork,
  ...rest
}: DeviceCountProps) => (
  <div
    {...rest}
    role="group"
    aria-label={name}
    className="flex shrink-0 items-center gap-1"
  >
    <svg aria-hidden width={16} height={16}>
      {sign}
    </svg>
    <span className="hidden text-label whitespace-nowrap text-ink-body @named-counts:inline @named-counts:group-has-data-long-span/day:hidden">
      {name}
    </span>
    <span className="font-mono text-value whitespace-nowrap">
      <span
        className={cn(
          (inWork ?? inDay) === 0 ? "text-ink-mute" : "font-semibold text-ink",
        )}
      >
        {inWork ?? inDay}
      </span>
      {inWork !== null && (
        <span className="text-value-small text-ink-mute">{`/${inDay}`}</span>
      )}
    </span>
  </div>
);
