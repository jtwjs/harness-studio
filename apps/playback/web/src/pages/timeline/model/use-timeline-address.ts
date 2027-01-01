import { useNavigate, useRouter } from "@tanstack/react-router";

import { useMissingValues } from "@/shared/model/missing-values";
import type { ShellLink } from "@/widgets/app-shell";

import type { TimelineSearch } from "./timeline-search";

const TIMELINE = "/p/$project/timeline";

export const useTimelineAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missingValues = useMissingValues();

  return {
    ...missingValues,
    linkHrefOf: (link: ShellLink) => router.buildLocation(link).href,
    openLink: (link: ShellLink) => void navigate(link),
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
