import { lazy, Suspense } from "react";

const PartsPage =
  import.meta.env.DEV && window.location.pathname === "/parts"
    ? lazy(async () => {
        const { PartsPage } = await import("@/pages/parts");
        return { default: PartsPage };
      })
    : null;

export const App = () =>
  PartsPage ? (
    <Suspense>
      <PartsPage />
    </Suspense>
  ) : (
    <h1>playback</h1>
  );
