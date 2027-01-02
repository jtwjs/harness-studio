import { PeriodPicker } from "@/entities/day";
import { ProjectListGate, useShellProjects } from "@/widgets/app-shell";

import {
  type DashboardSearch,
  DEFAULT_DAYS,
} from "../../model/dashboard-search";
import { useDashboardAddress } from "../../model/use-dashboard-address";
import { DashboardShell } from "../dashboard-shell";

interface DashboardPageProps {
  search: DashboardSearch;
}

export const DashboardPage = ({ search }: DashboardPageProps) => {
  const { openPeriod, replacePeriod } = useDashboardAddress();
  const { frame, listed } = useShellProjects({
    project: null,
    isOverview: true,
  });
  const { days = DEFAULT_DAYS } = search;

  return (
    <DashboardShell
      {...frame}
      days={search.days}
      headSlot={
        listed && (
          <PeriodPicker
            days={days}
            day={search.day ?? listed.listedDay}
            today={listed.listedDay}
            onDaysPick={(picked) => replacePeriod({ ...search, days: picked })}
            onDayOpen={(day) => openPeriod({ ...search, day })}
          />
        )
      }
    >
      <ProjectListGate project={null} pendingBody={null}>
        {() => null}
      </ProjectListGate>
    </DashboardShell>
  );
};
