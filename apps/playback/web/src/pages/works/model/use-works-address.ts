import { useNavigate, useRouter } from "@tanstack/react-router";

import { useMissingValues } from "@/shared/model/missing-values";
import type { ShellLink } from "@/widgets/app-shell";

import type { WorksSearch } from "./works-search";

const WORKS = "/p/$project/works";

export const useWorksAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missingValues = useMissingValues();

  return {
    ...missingValues,
    linkHrefOf: (link: ShellLink) => router.buildLocation(link).href,
    openLink: (link: ShellLink) => void navigate(link),
    hrefOf: (project: string, period: Pick<WorksSearch, "days" | "day">) =>
      router.buildLocation({ to: WORKS, params: { project }, search: period })
        .href,
    openPeriod: (project: string, period: Pick<WorksSearch, "days" | "day">) =>
      void navigate({ to: WORKS, params: { project }, search: period }),
    replaceView: (project: string, search: WorksSearch) =>
      void navigate({
        to: WORKS,
        params: { project },
        search,
        replace: true,
        state: true,
      }),
  };
};
