import { createFileRoute } from "@tanstack/react-router";

import { DevicesPage, parseDevicesSearch } from "@/pages/devices";

const HarnessRoute = () => (
  <DevicesPage project={null} search={Route.useSearch()} />
);

export const Route = createFileRoute("/devices")({
  validateSearch: parseDevicesSearch,
  component: HarnessRoute,
});
