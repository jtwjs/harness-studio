import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";

import type { MissingValue } from "@/widgets/app-shell";

import type { WorksSearch } from "./works-search";

const WORKS = "/p/$project/works";
const TIMELINE = "/p/$project/timeline";
// 부를 때마다 새 배열이면 주소가 바뀔 때마다 다시 그리고, 그때 `Navigate`가 또 이동해 끝나지 않는다.
const NONE_MISSING: MissingValue[] = [];

export const useWorksAddress = () => {
  const navigate = useNavigate();
  const router = useRouter();
  const missing = useLocation({
    select: ({ state }) => state.missing ?? NONE_MISSING,
  });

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
