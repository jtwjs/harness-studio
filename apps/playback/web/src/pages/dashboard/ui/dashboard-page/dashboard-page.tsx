import { usePrefetchQuery } from "@tanstack/react-query";
import { useState } from "react";

import { dayQueries } from "@/entities/day";
import { ProjectListGate, useShellProjects } from "@/widgets/app-shell";

import {
  type DashboardSearch,
  DEFAULT_DAYS,
} from "../../model/dashboard-search";
import { useDashboardAddress } from "../../model/use-dashboard-address";
import { DashboardFrame } from "../dashboard-frame";
import { DashboardPeriod } from "../dashboard-period";
import { DashboardShell } from "../dashboard-shell";
import { OpenedDashboard } from "../opened-dashboard";

interface DashboardPageProps {
  search: DashboardSearch;
}

export const DashboardPage = ({ search }: DashboardPageProps) => {
  const { days = DEFAULT_DAYS, day } = search;
  const [isRefreshing, setIsRefreshing] = useState(false);
  usePrefetchQuery(dayQueries.dashboard(days, day));
  const { openPeriod, replacePeriod } = useDashboardAddress();
  const { frame, listed } = useShellProjects({
    project: null,
    isOverview: true,
  });

  return (
    <DashboardShell
      {...frame}
      days={search.days}
      headSlot={
        listed && (
          <DashboardPeriod
            days={days}
            searchedDay={day}
            listedDay={listed.listedDay}
            isRefreshing={isRefreshing}
            onDaysPick={(picked) => replacePeriod({ ...search, days: picked })}
            onDayOpen={(opened) => openPeriod({ ...search, day: opened })}
          />
        )
      }
    >
      <ProjectListGate
        project={null}
        pendingBody={<DashboardFrame isLoading />}
      >
        {() => (
          <OpenedDashboard
            days={days}
            searchedDay={day}
            onRefreshingChange={setIsRefreshing}
          />
        )}
      </ProjectListGate>
    </DashboardShell>
  );
};
