import type { ReactNode } from "react";

import { DEVICE_WORDS } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { useRetryPlace } from "@/shared/model/retry-focus";
import { Skeleton } from "@/shared/ui/skeleton";

import { DEVICES } from "../../config/devices";
import { NAME_COLUMN, WIDE_NAME_COLUMN } from "../../config/name-column";
import { SLOT_WORDS } from "../../model/bar-words";
import { DeviceMark } from "../device-mark";

const NAME_WIDTHS = [132, 152, 108, 72];
const CARD = "rounded-lg border border-line bg-surface";

interface WorksFrameProps {
  /** 받는 중인 기간의 길이다. 주면 뼈대가 본문을 대신한다. */
  loadingDays?: PeriodDays;
  children?: ReactNode;
}

export const WorksFrame = ({ loadingDays, children }: WorksFrameProps) => {
  const isLoading = loadingDays !== undefined;
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="작업의 목록"
      aria-busy={isLoading}
      className="flex min-h-0 flex-1 flex-col gap-4 pb-2 outline-none"
    >
      {isLoading ? <WorksSkeleton days={loadingDays} /> : children}
    </section>
  );
};

const WorksSkeleton = ({ days }: { days: PeriodDays }) => (
  <>
    <div className={cn(CARD, "flex flex-col gap-x-6 px-4 py-3 wide:flex-row")}>
      <ul
        className={cn(
          "flex shrink-0 gap-4 text-label wide:flex-col wide:gap-0",
          WIDE_NAME_COLUMN,
        )}
      >
        {DEVICES.map((device) => (
          <li key={device} className="flex h-6 items-center gap-2">
            <DeviceMark device={device} />
            {DEVICE_WORDS[device]}
            <Skeleton width={24} />
          </li>
        ))}
      </ul>
      <div className="flex min-w-0 flex-1 flex-col text-label">
        <p className="flex h-6 items-center gap-3">
          <span className="font-medium">막히거나 위반한 때</span>
          <span className="text-ink-mute">{SLOT_WORDS[days]}</span>
        </p>
        <div className="mt-2 h-18">
          <div className="h-17.5 rounded-sm bg-line" />
        </div>
        <div className="mt-1 h-4" />
      </div>
    </div>
    <div className={CARD}>
      <div className="flex h-9 items-center px-4 text-label font-medium">
        <span className={cn("flex shrink-0 justify-between", NAME_COLUMN)}>
          <span>작업</span>
          <span>막힘</span>
        </span>
      </div>
      {NAME_WIDTHS.map((width) => (
        <div
          key={width}
          className="flex h-12 items-center gap-4 border-t border-line px-4 wide:gap-6"
        >
          <span
            className={cn(
              "flex shrink-0 items-center justify-between",
              NAME_COLUMN,
            )}
          >
            <Skeleton width={width} />
            <Skeleton width={24} />
          </span>
          <span className="min-w-0 flex-1">
            <Skeleton width={972} />
          </span>
        </div>
      ))}
    </div>
  </>
);
