import {
  ErrorBoundary,
  useErrorBoundaryFallbackProps,
} from "@suspensive/react";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import {
  Fragment,
  type ReactNode,
  Suspense,
  useEffect,
  useEffectEvent,
} from "react";

import { RetryPlaceContext, useRetryFocus } from "@/shared/model/retry-focus";

interface AsyncBoundaryProps {
  pendingFallback: ReactNode;
  /** 「다시 시도」는 초점을 받을 수 있는 것 가운데 맨 뒤에 둔다. 또 실패하면 초점이 거기로 간다. */
  rejectedFallback: (failure: { error: Error; reset: () => void }) => ReactNode;
  children: ReactNode;
}

export const AsyncBoundary = ({
  pendingFallback,
  rejectedFallback,
  children,
}: AsyncBoundaryProps) => {
  const { boundaryRef, place, expectRetry, settleReceived, settleRejected } =
    useRetryFocus();

  const retryWith = (resetQueries: () => void) => {
    expectRetry();
    resetQueries();
  };

  return (
    <QueryErrorResetBoundary>
      {({ reset: resetQueries }) => (
        <Fragment ref={boundaryRef}>
          <RetryPlaceContext value={place}>
            <ErrorBoundary
              onReset={() => retryWith(resetQueries)}
              fallback={
                <>
                  <Rejected fallback={rejectedFallback} />
                  <Settled onSettle={settleRejected} />
                </>
              }
            >
              <Suspense fallback={pendingFallback}>
                {children}
                <Settled onSettle={settleReceived} />
              </Suspense>
            </ErrorBoundary>
          </RetryPlaceContext>
        </Fragment>
      )}
    </QueryErrorResetBoundary>
  );
};

interface RejectedProps {
  fallback: AsyncBoundaryProps["rejectedFallback"];
}

const Rejected = ({ fallback }: RejectedProps) =>
  fallback(useErrorBoundaryFallbackProps());

/** 앞의 형제가 화면에 나온 뒤에 한 번 알린다. */
const Settled = ({ onSettle }: { onSettle: () => void }) => {
  const settle = useEffectEvent(onSettle);

  useEffect(() => {
    settle();
  }, []);

  return null;
};
