import {
  ErrorBoundary,
  useErrorBoundaryFallbackProps,
} from "@suspensive/react";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { type ReactNode, Suspense } from "react";

interface AsyncBoundaryProps {
  pendingFallback: ReactNode;
  rejectedFallback: (failure: { error: Error; reset: () => void }) => ReactNode;
  children: ReactNode;
}

export const AsyncBoundary = ({
  pendingFallback,
  rejectedFallback,
  children,
}: AsyncBoundaryProps) => (
  <QueryErrorResetBoundary>
    {({ reset: resetQueries }) => (
      <ErrorBoundary
        onReset={resetQueries}
        fallback={<Rejected fallback={rejectedFallback} />}
      >
        <Suspense fallback={pendingFallback}>{children}</Suspense>
      </ErrorBoundary>
    )}
  </QueryErrorResetBoundary>
);

interface RejectedProps {
  fallback: AsyncBoundaryProps["rejectedFallback"];
}

const Rejected = ({ fallback }: RejectedProps) =>
  fallback(useErrorBoundaryFallbackProps());
