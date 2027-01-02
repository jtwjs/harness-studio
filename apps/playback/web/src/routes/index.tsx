import { createFileRoute } from "@tanstack/react-router";

import { DashboardPage, parseDashboardSearch } from "@/pages/dashboard";

const DashboardRoute = () => <DashboardPage search={Route.useSearch()} />;

export const Route = createFileRoute("/")({
  validateSearch: parseDashboardSearch,
  component: DashboardRoute,
});
