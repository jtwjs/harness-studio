import { createFileRoute, useParams } from "@tanstack/react-router";

import { parseTimelineSearch, TimelinePage } from "@/pages/timeline";

/** 첫 주소에서 프로젝트의 주소로 옮겨도 화면이 새로 붙지 않게, 두 주소의 화면을 여기서 그린다. */
const TimelineRoute = () => {
  const { project = null } = useParams({ strict: false });

  return <TimelinePage project={project} search={Route.useSearch()} />;
};

export const Route = createFileRoute("/_timeline")({
  validateSearch: parseTimelineSearch,
  component: TimelineRoute,
});
