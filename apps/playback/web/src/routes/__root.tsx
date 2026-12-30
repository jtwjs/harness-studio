import { createRootRoute } from "@tanstack/react-router";

import { TimelinePage } from "@/pages/timeline";

export const Route = createRootRoute({
  notFoundComponent: () => <TimelinePage project={null} search={{}} />,
});
