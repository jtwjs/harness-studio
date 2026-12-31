import { type ComponentProps, useState } from "react";

import { useChangeEvents, useOpenedDay } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { AsyncBoundary } from "@/shared/ui/async-boundary";
import { Button } from "@/shared/ui/button";
import { Message } from "@/shared/ui/message";
import { failureReason, type Project } from "@/widgets/app-shell";

import { useToday } from "../../model/use-today";
import { useWorksAddress } from "../../model/use-works-address";
import type { WorksSearch } from "../../model/works-search";
import { PeriodPicker } from "../period-picker";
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
  const { isRefreshing } = useChangeEvents(project.key);
  const { days = 1 } = search;
  const day = useOpenedDay({ project, addressDay: search.day, listedDay });
  const today = useToday({ project: project.key, days, day, listedDay });

  const openDay = (next: string) =>
    openPeriod(project.key, { days: search.days, day: next });

  const pickDays = (picked: PeriodDays) => {
    setCarriedWork(search.work);
    replaceView(project.key, { ...search, days: picked });
  };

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
      onListRetry={onListRetry}
    >
      <AsyncBoundary
        key={`${project.key} ${days} ${day}`}
        pendingFallback={<WorksFrame isLoading />}
        rejectedFallback={({ error, reset }) => (
          <Message
            place="page"
            title="작업의 목록을 받지 못했다"
            lines={[failureReason(error)]}
            action={<Button onClick={reset}>다시 시도</Button>}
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
