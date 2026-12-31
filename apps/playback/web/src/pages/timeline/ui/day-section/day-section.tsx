import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import type { ComponentProps } from "react";

import { dayQueries, formatMoment, shortDay } from "@/entities/day";
import {
  useFocusRetryPlace,
  useRetryNoteFocus,
} from "@/shared/model/retry-focus";
import { LinkButton } from "@/shared/ui/link-button";

import { missingValues } from "../../model/missing-values";
import type { OpenedView } from "../../model/opened-view";
import type { TimelineSearch } from "../../model/timeline-search";
import { useFloorFocus } from "../../model/use-floor-focus";
import { useTimelineAddress } from "../../model/use-timeline-address";
import type { NextDay, WorkDays } from "../../model/work-days";
import { DayRows } from "../day-rows";
import { StageBoard } from "../stage-board";
import { StageLanes } from "../stage-lanes";
import { WaitingDay } from "../waiting-day";

interface DaySectionProps extends Pick<
  ComponentProps<typeof StageBoard>,
  "reasonsButton" | "reasons"
> {
  project: string;
  day: string;
  lastDay: string;
  search: TimelineSearch;
  /** 하루를 받기 전이거나 행동이 없으면 `null`이다. */
  opened: OpenedView | null;
  /** 고른 작업이 하루뿐이거나 아직 모르면 `null`이다. */
  workDays: WorkDays | null;
  /** 기록이 바뀌어 저절로 다시 받는 중이다. 받는 중이라고 알리지 않는다. */
  isRefreshing: boolean;
  /** 바닥으로 초점을 보낼 날이다. */
  isFloorAsked: boolean;
  onDayOpen: (day: string) => void;
  onNextDayOpen: (next: NextDay) => void;
  onFloorFocus: () => void;
}

export const DaySection = ({
  project,
  day,
  lastDay,
  search,
  opened,
  workDays,
  reasonsButton,
  reasons,
  isRefreshing,
  isFloorAsked,
  onDayOpen,
  onNextDayOpen,
  onFloorFocus,
}: DaySectionProps) => {
  const { replaceView } = useTimelineAddress();
  const { data, dataUpdatedAt, isError, isFetching, refetch } =
    useSuspenseQuery(dayQueries.day(project, day));
  const focusTimeline = useFocusRetryPlace();
  const { retryRef, expectRetry } = useRetryNoteFocus({
    isFetching,
    onReceivedFocus: () => focusTimeline?.(),
  });
  useFloorFocus({
    isAsked: isFloorAsked,
    hasFloor: data.actions.length > 0 && opened !== null,
    onFocus: onFloorFocus,
  });
  const missing = missingValues(data, search);
  const isLoading = isFetching && !isRefreshing;

  const retry = () => {
    expectRetry();
    void refetch();
  };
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
          <LinkButton ref={retryRef} onClick={retry}>
            다시 시도
          </LinkButton>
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
      {data.actions.length === 0 && (
        <DayRows notes={notice}>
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
      )}
      {data.actions.length > 0 && !opened && <WaitingDay panel={reasons} />}
      {data.actions.length > 0 && opened && (
        <StageBoard
          day={data}
          search={search}
          opened={opened}
          workDays={workDays}
          reasonsButton={reasonsButton}
          reasons={reasons}
          notice={notice}
          onViewChange={(view) => replaceView(project, { ...search, ...view })}
          onNextDayOpen={onNextDayOpen}
        />
      )}
    </>
  );
};
