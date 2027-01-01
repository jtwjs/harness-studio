import { useNavigate, useRouter } from "@tanstack/react-router";

import { useMissingValues } from "@/shared/model/missing-values";
import type { ShellLink } from "@/widgets/app-shell";

import type { DevicesSearch } from "./devices-search";

export const useDevicesAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missingValues = useMissingValues();

  return {
    ...missingValues,
    linkHrefOf: (link: ShellLink) => router.buildLocation(link).href,
    openLink: (link: ShellLink) => void navigate(link),
    openPeriod: (period: Pick<DevicesSearch, "days" | "day">) =>
      void navigate({ to: ".", search: period }),
    openView: (search: DevicesSearch) => void navigate({ to: ".", search }),
    replaceView: (search: DevicesSearch) =>
      void navigate({ to: ".", search, replace: true, state: true }),
  };
};
