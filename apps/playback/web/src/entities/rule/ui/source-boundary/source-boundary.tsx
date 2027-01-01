import type { ReactNode } from "react";

import { useRetryPlace } from "@/shared/model/retry-focus";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { RetryNote } from "@/shared/ui/retry-note";
import { Skeleton } from "@/shared/ui/skeleton";

interface SourceBoundaryProps {
  noteOf: (error: Error) => { title: string; reason?: string };
  children: ReactNode;
}

export const SourceBoundary = ({ noteOf, children }: SourceBoundaryProps) => (
  <AsyncBoundary
    pendingFallback={<Skeleton width={200} />}
    rejectedFallback={({ error, reset, isRetrying }) => (
      <RetryNote {...noteOf(error)} isRetrying={isRetrying} onRetry={reset} />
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
