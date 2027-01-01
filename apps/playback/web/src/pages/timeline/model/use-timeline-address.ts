import { useNavigate, useRouter } from "@tanstack/react-router";

import { useMissingValues } from "@/shared/model/missing-values";
import { useRouterLinks } from "@/shared/model/router-links";

import type { TimelineSearch } from "./timeline-search";

const TIMELINE = "/p/$project/timeline";

export const useTimelineAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missingValues = useMissingValues();
  const routerLinks = useRouterLinks();

  return {
    ...missingValues,
    ...routerLinks,
    hrefOf: (project: string) =>
      router.buildLocation({ to: TIMELINE, params: { project } }).href,
    openProject: (project: string) =>
      void navigate({ to: TIMELINE, params: { project } }),
    openDay: (
      project: string,
      day: string,
      view: Pick<TimelineSearch, "work" | "at"> = {},
    ) =>
      void navigate({
        to: TIMELINE,
        params: { project },
        search: { ...view, day },
      }),
    replaceView: (project: string, search: TimelineSearch) =>
      void navigate({
        to: TIMELINE,
        params: { project },
        search,
        replace: true,
        state: true,
      }),
  };
};
