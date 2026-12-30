import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";

import { dayQueries, formatMoment } from "@/entities/day";
import { LinkButton } from "@/shared/ui/link-button";

import { shortDay } from "../../model/calendar-day";
import { missingValues } from "../../model/missing-values";
import type { TimelineSearch } from "../../model/timeline-search";
import { useTimelineAddress } from "../../model/use-timeline-address";
import { DayRows } from "../day-frame";
import { StageBoard } from "../stage-board";
import { StageLanes } from "../stage-lanes";

interface DaySectionProps {
  project: string;
  day: string;
  lastDay: string;
  search: TimelineSearch;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
  onDayOpen: (day: string) => void;
}

export const DaySection = ({
  project,
  day,
  lastDay,
  search,
  isRefreshing,
  onDayOpen,
}: DaySectionProps) => {
  const { replaceView } = useTimelineAddress();
  const { data, dataUpdatedAt, isError, isFetching, refetch } =
    useSuspenseQuery(dayQueries.day(project, day));
  const missing = missingValues(data, search);
  const isLoading = isFetching && !isRefreshing;

  const notice = (
    <div
      role="status"
      className="flex shrink-0 items-center gap-2 text-label text-ink-mute not-empty:h-8"
    >
      {data.unreadAgentFiles > 0 && (
        <span className="text-ink">
          {`못 읽은 에이전트 기록 ${data.unreadAgentFiles}`}
        </span>
      )}
      {isLoading && <span>받는 중</span>}
      {isError && !isLoading && (
        <>
          <span>{`마지막 ${formatMoment(dataUpdatedAt)}`}</span>
          <LinkButton onClick={() => void refetch()}>다시 시도</LinkButton>
        </>
      )}
    </div>
  );

  return (
    <>
      {missing.length > 0 && (
        <Navigate
          to="/p/$project/timeline"
          params={{ project }}
          search={{
            ...search,
            work: missing.includes("work") ? undefined : search.work,
            action: missing.includes("action") ? undefined : search.action,
          }}
          state={{ missing }}
          replace
        />
      )}
      {data.actions.length === 0 ? (
        <DayRows footer={notice}>
          <StageLanes>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <p className="text-heading text-ink">
                {`${shortDay(day)}에 한 작업 없음`}
              </p>
              {day !== lastDay && (
                <LinkButton onClick={() => onDayOpen(lastDay)}>
                  마지막 작업이 있는 날로
                </LinkButton>
              )}
            </div>
          </StageLanes>
        </DayRows>
      ) : (
        <StageBoard
          day={data}
          search={search}
          notice={notice}
          onViewChange={(view) => replaceView(project, { ...search, ...view })}
        />
      )}
    </>
  );
};
