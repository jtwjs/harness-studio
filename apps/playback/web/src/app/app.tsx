import { createRouter, RouterProvider } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";

import { routeTree } from "../routeTree.gen";
import { parseSearch, stringifySearch } from "./search-text";

const PartsPage =
  import.meta.env.DEV && window.location.pathname === "/parts"
    ? lazy(async () => {
        const { PartsPage } = await import("@/pages/parts");
        return { default: PartsPage };
      })
    : null;

const router = createRouter({
  routeTree,
  parseSearch,
  stringifySearch,
  // 켜 두면 라우터가 영어로 된 자기 오류 화면을 먼저 그린다.
  disableGlobalCatchBoundary: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export const App = () =>
  PartsPage ? (
    <Suspense>
      <PartsPage />
    </Suspense>
  ) : (
    <AsyncBoundary
      pendingFallback={null}
      rejectedFallback={({ reset, isRetrying }) => (
        <Message
          place="page"
          title="화면을 그리지 못했다"
          lines={["다시 시도해도 같으면 브라우저의 콘솔에 까닭이 있다."]}
          action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
        />
      )}
    >
      <RouterProvider router={router} />
    </AsyncBoundary>
  );
