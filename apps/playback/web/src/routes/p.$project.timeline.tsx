import { createFileRoute } from "@tanstack/react-router";

import { parseTimelineSearch, TimelinePage } from "@/pages/timeline";

const TimelineRoute = () => (
  <TimelinePage
    project={Route.useParams().project}
    search={Route.useSearch()}
  />
);

export const Route = createFileRoute("/p/$project/timeline")({
  validateSearch: parseTimelineSearch,
  component: TimelineRoute,
});
