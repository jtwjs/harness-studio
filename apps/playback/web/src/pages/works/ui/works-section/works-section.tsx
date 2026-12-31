import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import { dayQueries, periodWords } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { LinkButton } from "@/shared/ui/link-button";
import { type Project, RefetchNote, useRefetchNote } from "@/widgets/app-shell";

import { hasNoRecord, periodBars } from "../../model/period-bars";
import type { WorksSearch } from "../../model/works-search";
import { PeriodChart } from "../period-chart";
import { WorksFrame } from "../works-frame";
import { WorksTable } from "../works-table";

interface WorksSectionProps {
  project: Project;
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  day: string;
  search: WorksSearch;
  /** 다른 기간에서 이어받은 작업이다. 이 기간에 없어도 주소가 틀렸다고 알리지 않는다. */
  carriedWork: string | undefined;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
  onDayOpen: (day: string) => void;
  onWorkPick: (work: string) => void;
}

export const WorksSection = ({
  project: { key: project, lastDay },
  days,
  day,
  search,
  carriedWork,
  isRefreshing,
  onDayOpen,
  onWorkPick,
}: WorksSectionProps) => {
  const query = useSuspenseQuery(dayQueries.period(project, days, day));
  const { works, base, unknownViolations, measured } = query.data;
  const note = useRefetchNote({ query, isRefreshing });
  const isWorkMissing =
    search.work !== undefined && !works.some(({ key }) => key === search.work);
  const bars = periodBars(query.data);
  const isEmpty = works.length === 0 && base.sessions === 0;
  const hasChart =
    !isEmpty || unknownViolations.length > 0 || bars.every(hasNoRecord);

  return (
    <WorksFrame>
      {isWorkMissing && (
        <Navigate
          to="/p/$project/works"
          params={{ project }}
          search={{ ...search, work: undefined }}
          state={search.work === carriedWork ? true : { missing: ["work"] }}
          replace
        />
      )}
      {isEmpty && (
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
      {hasChart && (
        <PeriodChart bars={bars} days={days} readAt={measured.readAt} />
      )}
      {!isEmpty && (
        <WorksTable
          period={query.data}
          selectedWork={search.work}
          onWorkPick={onWorkPick}
        />
      )}
      <RefetchNote {...note} />
    </WorksFrame>
  );
};
