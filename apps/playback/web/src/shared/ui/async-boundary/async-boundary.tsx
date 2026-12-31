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
  useTransition,
} from "react";

import { RetryPlaceContext, useRetryFocus } from "@/shared/model/retry-focus";

interface AsyncBoundaryProps {
  pendingFallback: ReactNode;
  /** 「다시 시도」는 초점을 받을 수 있는 것 가운데 맨 뒤에 둔다. 또 실패하면 초점이 거기로 간다. */
  rejectedFallback: (failure: {
    error: Error;
    reset: () => void;
    isRetrying: boolean;
  }) => ReactNode;
  children: ReactNode;
  /**
   * 다시 시도할 때 같이 바꿀 상태가 경계 밖에 있으면 여기서 바꾼다.
   * 경계 둘이 같은 상태를 바꾸지 않는다. React가 둘을 묶어 그려, 먼저 온 답도 늦은 답을 기다린다.
   */
  onRetry?: () => void;
}

export const AsyncBoundary = ({
  pendingFallback,
  rejectedFallback,
  children,
  onRetry,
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
            <Suspense fallback={pendingFallback}>
              <ErrorBoundary
                onReset={() => retryWith(resetQueries)}
                fallback={
                  <>
                    <Rejected fallback={rejectedFallback} onRetry={onRetry} />
                    <Settled onSettle={settleRejected} />
                  </>
                }
              >
                {children}
                <Settled onSettle={settleReceived} />
              </ErrorBoundary>
            </Suspense>
          </RetryPlaceContext>
        </Fragment>
      )}
    </QueryErrorResetBoundary>
  );
};

interface RejectedProps {
  fallback: AsyncBoundaryProps["rejectedFallback"];
  onRetry: (() => void) | undefined;
}

/**
 * 답이 올 때까지 실패 알림을 둔다. 바로 비우고 기다리면, 함께 기다리는 경계 둘을 React가 번갈아 끝없이 다시 그릴 때가 있다.
 * Suspense가 ErrorBoundary 안에 있으면 새로 붙는 것이라 transition이어도 바로 비운다.
 */
const Rejected = ({ fallback, onRetry }: RejectedProps) => {
  const { error, reset } = useErrorBoundaryFallbackProps();
  const [isRetrying, startRetry] = useTransition();

  return fallback({
    error,
    isRetrying,
    reset: () => {
      startRetry(() => {
        reset();
        onRetry?.();
      });
    },
  });
};

/** 앞의 형제가 화면에 나온 뒤에 한 번 알린다. */
const Settled = ({ onSettle }: { onSettle: () => void }) => {
  const settle = useEffectEvent(onSettle);

  useEffect(() => {
    settle();
  }, []);

  return null;
};
