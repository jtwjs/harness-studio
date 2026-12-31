import { createRootRoute, Navigate, Outlet } from "@tanstack/react-router";

import { ClosedNoticeProvider } from "@/widgets/app-shell";

const RootRoute = () => (
  <ClosedNoticeProvider>
    <Outlet />
  </ClosedNoticeProvider>
);

export const Route = createRootRoute({
  component: RootRoute,
  notFoundComponent: () => <Navigate to="/" replace />,
});
