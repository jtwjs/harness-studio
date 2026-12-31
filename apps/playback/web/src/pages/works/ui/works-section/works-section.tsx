import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import { dayQueries, periodWords } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { LinkButton } from "@/shared/ui/link-button";
import { type Project, RefetchNote, useRefetchNote } from "@/widgets/app-shell";

import type { WorksSearch } from "../../model/works-search";
import { WorksFrame } from "../works-frame";

interface WorksSectionProps {
  project: Project;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  search: WorksSearch;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
  onDayOpen: (day: string) => void;
}

export const WorksSection = ({
  project: { key: project, lastDay },
  days,
  day,
  search,
  isRefreshing,
  onDayOpen,
}: WorksSectionProps) => {
  const query = useSuspenseQuery(dayQueries.period(project, days, day));
  const { works, base } = query.data;
  const note = useRefetchNote({ query, isRefreshing });
  const isWorkMissing =
    search.work !== undefined && !works.some(({ key }) => key === search.work);

  return (
    <WorksFrame>
      {isWorkMissing && (
        <Navigate
          to="/p/$project/works"
          params={{ project }}
          search={{ ...search, work: undefined }}
          state={{ missing: ["work"] }}
          replace
        />
      )}
      {works.length === 0 && base.sessions === 0 && (
        <div className="flex min-h-12 flex-wrap items-center gap-x-3 rounded-lg border border-line bg-surface px-4">
          <p className="text-body">
            {`${periodWords(day, days)}에 한 작업 없음`}
          </p>
          {lastDay !== null && lastDay !== day && (
            <LinkButton onClick={() => onDayOpen(lastDay)}>
              마지막 작업이 있는 날로
            </LinkButton>
          )}
        </div>
      )}
      <RefetchNote {...note} />
    </WorksFrame>
  );
};
