import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";

import type { MissingValue } from "@/widgets/app-shell";

import type { WorksSearch } from "./works-search";

const WORKS = "/p/$project/works";
const TIMELINE = "/p/$project/timeline";

export const useWorksAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missing = useLocation({ select: ({ state }) => state.missing ?? [] });

  return {
    missing,
    hrefOf: (project: string, period: Pick<WorksSearch, "days" | "day">) =>
      router.buildLocation({ to: WORKS, params: { project }, search: period })
        .href,
    timelineHrefOf: (project: string, day: string | undefined) =>
      router.buildLocation({
        to: TIMELINE,
        params: { project },
        search: { day },
      }).href,
    openPeriod: (project: string, period: Pick<WorksSearch, "days" | "day">) =>
      void navigate({ to: WORKS, params: { project }, search: period }),
    openTimeline: (project: string, day: string | undefined) =>
      void navigate({ to: TIMELINE, params: { project }, search: { day } }),
    replaceView: (project: string, search: WorksSearch) =>
      void navigate({
        to: WORKS,
        params: { project },
        search,
        replace: true,
        state: true,
      }),
    dismissMissing: (value: MissingValue) =>
      void navigate({
        to: ".",
        search: true,
        replace: true,
        state: { missing: missing.filter((shown) => shown !== value) },
      }),
  };
};
