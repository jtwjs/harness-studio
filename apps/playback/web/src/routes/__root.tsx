import { createRootRoute, Outlet } from "@tanstack/react-router";

import { TimelinePage } from "@/pages/timeline";
import { ClosedNoticeProvider } from "@/widgets/app-shell";

const RootRoute = () => (
  <ClosedNoticeProvider>
    <Outlet />
  </ClosedNoticeProvider>
);

export const Route = createRootRoute({
  component: RootRoute,
  notFoundComponent: () => <TimelinePage project={null} search={{}} />,
});
