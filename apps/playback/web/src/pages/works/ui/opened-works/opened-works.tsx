import { type ComponentProps, useState } from "react";

import {
  dayQueries,
  PeriodPicker,
  useChangeEvents,
  useOpenedDay,
} from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Message } from "@/shared/ui/message";
import { RetryButton } from "@/shared/ui/retry-button";
import { failureReason, type Project } from "@/widgets/app-shell";

import { useSelectedWork } from "../../model/use-selected-work";
import { useToday } from "../../model/use-today";
import { useWorksAddress } from "../../model/use-works-address";
import { workRowId } from "../../model/work-row-id";
import type { WorksSearch } from "../../model/works-search";
import { WorkDetail } from "../work-detail";
import { WorksFrame } from "../works-frame";
import { WorksSection } from "../works-section";
import { WorksShell } from "../works-shell";

interface OpenedWorksProps extends Pick<
  ComponentProps<typeof WorksShell>,
  "onListRetry"
> {
  projects: Project[];
  project: Project;
  /** 목록을 받은 날이다. */
  listedDay: string;
  search: WorksSearch;
}

export const OpenedWorks = ({
  projects,
  project,
  listedDay,
  search,
  onListRetry,
}: OpenedWorksProps) => {
  const [carriedWork, setCarriedWork] = useState<string>();
  const { openPeriod, replaceView } = useWorksAddress();
  const { isRefreshing } = useChangeEvents({
    project: project.key,
    queryKey: dayQueries.project(project.key),
  });
  const { days = 1 } = search;
  const day = useOpenedDay({ project, addressDay: search.day, listedDay });
  const today = useToday({ project: project.key, days, day, listedDay });

  const selected = useSelectedWork({
    project: project.key,
    days,
    day,
    work: search.work,
  });

  const openDay = (next: string) =>
    openPeriod(project.key, { days: search.days, day: next });

  const pickDays = (picked: PeriodDays) => {
    setCarriedWork(search.work);
    replaceView(project.key, { ...search, days: picked });
  };

  const closeDetail = () =>
    replaceView(project.key, { ...search, work: undefined });

  return (
    <WorksShell
      projects={projects}
      currentProject={project.key}
      days={search.days}
      day={day}
      headSlot={
        <PeriodPicker
          days={days}
          day={day}
          today={today}
          onDaysPick={pickDays}
          onDayOpen={openDay}
        />
      }
      detail={
        selected
          ? {
              id: selected.work.key,
              ownerId: workRowId(selected.work.key),
              content: (
                <WorkDetail
                  key={selected.work.key}
                  period={selected.period}
                  work={selected.work}
                  onClose={closeDetail}
                />
              ),
              onClose: closeDetail,
            }
          : undefined
      }
      onListRetry={onListRetry}
    >
      <AsyncBoundary
        key={`${project.key} ${days} ${day}`}
        pendingFallback={<WorksFrame loadingDays={days} />}
        rejectedFallback={({ error, reset, isRetrying }) => (
          <Message
            place="page"
            title="작업의 목록을 받지 못했다"
            lines={[failureReason(error)]}
            action={<RetryButton isRetrying={isRetrying} onRetry={reset} />}
          />
        )}
      >
        <WorksSection
          project={project}
          days={days}
          day={day}
          search={search}
          carriedWork={carriedWork}
          isRefreshing={isRefreshing}
          onDayOpen={openDay}
          onWorkPick={(work) => replaceView(project.key, { ...search, work })}
        />
      </AsyncBoundary>
    </WorksShell>
  );
};
