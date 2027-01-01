import { createFileRoute } from "@tanstack/react-router";

import { DevicesPage, parseDevicesSearch } from "@/pages/devices";

const DevicesRoute = () => (
  <DevicesPage project={Route.useParams().project} search={Route.useSearch()} />
);

export const Route = createFileRoute("/p/$project/devices")({
  validateSearch: parseDevicesSearch,
  component: DevicesRoute,
});
