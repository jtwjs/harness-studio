import { useNavigate } from "@tanstack/react-router";

import { useMissingValues } from "@/shared/model/missing-values";
import { useRouterLinks } from "@/shared/model/router-links";

import type { DevicesSearch } from "./devices-search";

export const useDevicesAddress = () => {
  const navigate = useNavigate();
  const missingValues = useMissingValues();
  const routerLinks = useRouterLinks();

  return {
    ...missingValues,
    ...routerLinks,
    openPeriod: (period: Pick<DevicesSearch, "days" | "day" | "kind">) =>
      void navigate({ to: ".", search: period }),
    openView: (search: DevicesSearch) => void navigate({ to: ".", search }),
    replaceView: (search: DevicesSearch) =>
      void navigate({ to: ".", search, replace: true, state: true }),
  };
};
