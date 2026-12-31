import { createFileRoute } from "@tanstack/react-router";

import { parseWorksSearch, WorksPage } from "@/pages/works";

const WorksRoute = () => (
  <WorksPage project={Route.useParams().project} search={Route.useSearch()} />
);

export const Route = createFileRoute("/p/$project/works")({
  validateSearch: parseWorksSearch,
  component: WorksRoute,
});
