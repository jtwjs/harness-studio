import { X } from "lucide-react";
import type { ReactNode } from "react";

import { type Device, DeviceMark } from "@/entities/day";
import { cn } from "@/shared/lib/cn";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { IconButton } from "@/shared/ui/icon-button";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";
import { Skeleton } from "@/shared/ui/skeleton";
import { failureReason } from "@/widgets/app-shell";

const LOADING_ROWS = [88, 56, 104];

interface DetailPanelProps {
  device: Device;
  name: string;
  /** 기록에 있는 장치의 이름이다. 아니면 여러 훅을 모은 줄의 이름이다. */
  isNamed: boolean;
  failureTitle: string;
  /** 상세가 오기 전과 못 받았을 때도 보이는 것이다. */
  summary: ReactNode;
  /** 상세를 받는 본문이다. */
  children: ReactNode;
  onClose: () => void;
}

export const DetailPanel = ({
  device,
  name,
  isNamed,
  failureTitle,
  summary,
  children,
  onClose,
}: DetailPanelProps) => (
  <div className="flex min-h-0 flex-1 flex-col">
    <div className="flex min-h-12 shrink-0 items-start gap-2 border-b border-line px-4 pt-4 pb-1">
      <span className="flex h-6 shrink-0 items-center">
        <DeviceMark device={device} />
      </span>
      <h2
        className={cn(
          "min-w-0 text-title wrap-anywhere text-ink",
          isNamed && "font-mono",
        )}
      >
        {name}
      </h2>
      <IconButton
        label="닫기"
        onClick={onClose}
        className="-mt-0.5 ml-auto border-transparent"
      >
        <X />
      </IconButton>
    </div>
    <div className="relative steady-scrollbar min-h-0 flex-1 overflow-y-auto">
      {summary}
      <AsyncBoundary
        pendingFallback={<BodySkeleton />}
        rejectedFallback={({ error, reset, isRetrying }) => (
          <Message
            place="panel"
            title={failureTitle}
            lines={[failureReason(error)]}
            action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
            className="border-t border-line"
          />
        )}
      >
        {children}
      </AsyncBoundary>
    </div>
  </div>
);

const BodySkeleton = () => (
  <div className="border-t border-line px-4 py-2">
    {LOADING_ROWS.map((width) => (
      <div key={width} className="flex h-5 items-center">
        <Skeleton width={width} />
      </div>
    ))}
  </div>
);
