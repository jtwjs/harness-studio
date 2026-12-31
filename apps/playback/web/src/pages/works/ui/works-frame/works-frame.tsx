import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { useRetryPlace } from "@/shared/model/retry-focus";
import { Skeleton } from "@/shared/ui/skeleton";

import { DEVICE_WORDS, DEVICES } from "../../config/devices";

const NAME_WIDTHS = [132, 152, 108, 72];
const CARD = "rounded-lg border border-line bg-surface";

interface WorksFrameProps {
  isLoading?: boolean;
  /** 받는 중이면 뼈대가 대신한다. */
  children?: ReactNode;
}

export const WorksFrame = ({
  isLoading = false,
  children,
}: WorksFrameProps) => {
  const retryPlace = useRetryPlace();

  return (
    <section
      ref={isLoading ? undefined : retryPlace}
      tabIndex={-1}
      aria-label="작업의 목록"
      aria-busy={isLoading}
      className="flex min-h-0 flex-1 flex-col gap-4 pb-2 outline-none"
    >
      {isLoading ? <WorksSkeleton /> : children}
    </section>
  );
};

const WorksSkeleton = () => (
  <>
    <div className={cn(CARD, "flex flex-col gap-x-6 px-4 py-3 wide:flex-row")}>
      <ul className="flex shrink-0 gap-4 text-label wide:w-76 wide:flex-col wide:gap-0">
        {DEVICES.map((device) => (
          <li key={device} className="flex h-6 items-center gap-2">
            {DEVICE_WORDS[device]}
            <Skeleton width={24} />
          </li>
        ))}
      </ul>
      <div className="flex min-w-0 flex-1 flex-col text-label font-medium">
        <p className="flex h-6 items-center">막히거나 위반한 때</p>
        <div className="mt-2 h-18 border-b border-line" />
        <div className="mt-1 h-4" />
      </div>
    </div>
    <div className={CARD}>
      <div className="flex h-9 items-center px-4 text-label font-medium">
        <span className="flex w-60 shrink-0 justify-between wide:w-76">
          <span>작업</span>
          <span>막힘</span>
        </span>
      </div>
      {NAME_WIDTHS.map((width) => (
        <div
          key={width}
          className="flex h-12 items-center gap-4 border-t border-line px-4 wide:gap-6"
        >
          <span className="flex w-60 shrink-0 items-center justify-between wide:w-76">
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
