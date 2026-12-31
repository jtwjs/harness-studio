import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";

import type { MissingValue } from "./missing-values";
import type { TimelineSearch } from "./timeline-search";

const TIMELINE = "/p/$project/timeline";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** 주소에서 뺀 값이다. 주소를 바꾼 뒤에도 알림을 남기려고 기록에 붙인다. */
    missing?: MissingValue[];
  }
}

export const useTimelineAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missing = useLocation({ select: ({ state }) => state.missing ?? [] });

  return {
    missing,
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
    dismissMissing: (value: MissingValue) =>
      void navigate({
        to: ".",
        search: true,
        replace: true,
        state: { missing: missing.filter((shown) => shown !== value) },
      }),
  };
};
