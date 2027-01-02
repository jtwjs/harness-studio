import { useNavigate } from "@tanstack/react-router";

import { useMissingValues } from "@/shared/model/missing-values";
import { useRouterLinks } from "@/shared/model/router-links";

import type { DashboardSearch } from "./dashboard-search";

export const useDashboardAddress = () => {
  const navigate = useNavigate();
  const missingValues = useMissingValues();
  const routerLinks = useRouterLinks();

  return {
    ...missingValues,
    ...routerLinks,
    openPeriod: (search: DashboardSearch) => void navigate({ to: "/", search }),
    replacePeriod: (search: DashboardSearch) =>
      void navigate({ to: "/", search, replace: true, state: true }),
  };
};
