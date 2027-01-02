import { Navigate } from "@tanstack/react-router";
import { useState } from "react";

import { useOpenedDay } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import { ProjectGate, useShellProjects } from "@/widgets/app-shell";

import { useSelectedWork } from "../../model/use-selected-work";
import { useWorksAddress } from "../../model/use-works-address";
import { workRowId } from "../../model/work-row-id";
import type { WorksSearch } from "../../model/works-search";
import { OpenedWorks } from "../opened-works";
import { WorkDetail } from "../work-detail";
import { WorksFrame } from "../works-frame";
import { WorksPeriod } from "../works-period";
import { WorksShell } from "../works-shell";

interface WorksPageProps {
  project: string;
  search: WorksSearch;
}

export const WorksPage = ({ project, search }: WorksPageProps) => {
  const [carriedWork, setCarriedWork] = useState<string>();
  const { openPeriod, replaceView } = useWorksAddress();
  const { frame, listed } = useShellProjects({ project });
  const { days = 1 } = search;
  const day = useOpenedDay({
    project,
    listed: listed?.opened ? { ...listed, ...listed.opened } : null,
    addressDay: search.day,
  });
  const selected = useSelectedWork({ project, days, day, work: search.work });

  const openDay = (next: string) =>
    openPeriod(project, { days: search.days, day: next });

  const pickDays = (picked: PeriodDays) => {
    setCarriedWork(search.work);
    replaceView(project, { ...search, days: picked });
  };

  const closeDetail = () =>
    replaceView(project, { ...search, work: undefined });

  return (
    <WorksShell
      {...frame}
      days={search.days}
      day={day}
      headSlot={
        listed &&
        day !== undefined && (
          <WorksPeriod
            project={project}
            days={days}
            day={day}
            listedDay={listed.listedDay}
            onDaysPick={pickDays}
            onDayOpen={openDay}
          />
        )
      }
      detail={
        listed && selected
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
    >
      <ProjectGate
        project={project}
        pendingBody={<WorksFrame loadingDays={days} />}
        renderUnknown={(latest) => (
          <Navigate
            to="/p/$project/works"
            params={{ project: latest.key }}
            search={{ days: search.days }}
            state={{ missing: ["project"] }}
            replace
          />
        )}
      >
        {(opened) =>
          day !== undefined && (
            <OpenedWorks
              project={opened.project}
              days={days}
              day={day}
              search={search}
              carriedWork={carriedWork}
              onDayOpen={openDay}
              onWorkPick={(work) => replaceView(project, { ...search, work })}
            />
          )
        }
      </ProjectGate>
    </WorksShell>
  );
};
