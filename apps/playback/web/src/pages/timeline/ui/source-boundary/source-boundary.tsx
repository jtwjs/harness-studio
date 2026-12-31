import type { ReactNode } from "react";

import { useRetryPlace } from "@/shared/model/retry-focus";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { RetryNote } from "@/shared/ui/retry-note";
import { Skeleton } from "@/shared/ui/skeleton";
import { failureReason } from "@/widgets/app-shell";

interface SourceBoundaryProps {
  children: ReactNode;
  onRetry?: () => void;
}

export const SourceBoundary = ({ children, onRetry }: SourceBoundaryProps) => (
  <AsyncBoundary
    pendingFallback={<Skeleton width={200} />}
    rejectedFallback={({ error, reset }) => (
      <SourceFailure error={error} onReset={reset} onRetry={onRetry} />
    )}
  >
    <ReceivedSource>{children}</ReceivedSource>
  </AsyncBoundary>
);

const ReceivedSource = ({ children }: { children: ReactNode }) => (
  <div
    ref={useRetryPlace()}
    tabIndex={-1}
    className="flex flex-col gap-1 outline-none"
  >
    {children}
  </div>
);

interface SourceFailureProps {
  error: Error;
  onReset: () => void;
  onRetry: (() => void) | undefined;
}

const SourceFailure = ({ error, onReset, onRetry }: SourceFailureProps) => {
  const retry = () => {
    onReset();
    onRetry?.();
  };

  return (
    <RetryNote
      title="원문을 받지 못했다"
      reason={failureReason(error)}
      onRetry={retry}
    />
  );
};
