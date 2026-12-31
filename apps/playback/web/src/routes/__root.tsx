import { createRootRoute, Outlet } from "@tanstack/react-router";

import { ClosedNoticeProvider, TimelinePage } from "@/pages/timeline";

const RootRoute = () => (
  <ClosedNoticeProvider>
    <Outlet />
  </ClosedNoticeProvider>
);

export const Route = createRootRoute({
  component: RootRoute,
  notFoundComponent: () => <TimelinePage project={null} search={{}} />,
});
