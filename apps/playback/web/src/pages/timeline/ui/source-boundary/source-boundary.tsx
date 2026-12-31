import type { ReactNode } from "react";

import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Skeleton } from "@/shared/ui/skeleton";

import { failureReason } from "../../model/failure-reason";
import { RetryNote } from "../retry-note";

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
    {children}
  </AsyncBoundary>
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
