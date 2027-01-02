import type { ComponentProps } from "react";

import {
  dashboardLink,
  harnessLink,
  ProjectShell,
  type ScreenKey,
  screenLink,
  screenTabs,
} from "@/widgets/app-shell";

import { useWorksAddress } from "../../model/use-works-address";
import type { WorksSearch } from "../../model/works-search";

interface WorksShellProps
  extends
    Pick<
      ComponentProps<typeof ProjectShell>,
      | "projects"
      | "currentProject"
      | "unopened"
      | "headSlot"
      | "detail"
      | "children"
      | "onListRetry"
    >,
    Pick<WorksSearch, "days"> {
  /** 기간의 마지막 날이다. 아직 모르면 없다. */
  day: string | undefined;
}

export const WorksShell = ({
  currentProject,
  days,
  day,
  ...shell
}: WorksShellProps) => {
  const { missing, hrefOf, linkHrefOf, openPeriod, openLink, dismissMissing } =
    useWorksAddress();

  const tabLink = (project: string, screen: ScreenKey) =>
    screenLink({
      project,
      screen,
      search: screen === "works" ? { days, day } : { day },
    });

  const openTab = (screen: ScreenKey) => {
    if (currentProject !== null) openLink(tabLink(currentProject, screen));
  };

  return (
    <ProjectShell
      {...shell}
      currentProject={currentProject}
      tabs={
        currentProject === null
          ? []
          : screenTabs("works", (screen) =>
              linkHrefOf(tabLink(currentProject, screen)),
            )
      }
      missing={missing}
      keyGuide={KEY_GUIDE}
      dashboardHref={linkHrefOf(dashboardLink({ days }))}
      harnessHref={linkHrefOf(harnessLink({ days }))}
      hrefOf={(project) => hrefOf(project, { days })}
      onDashboardOpen={() => openLink(dashboardLink({ days }))}
      onHarnessOpen={() => openLink(harnessLink({ days }))}
      onProjectOpen={(project) => openPeriod(project, { days })}
      onTabOpen={openTab}
      onMissingClose={dismissMissing}
    />
  );
};

const KEY_GUIDE = {
  keys: [
    { name: "다음 단추로 옮기기", keys: ["Tab"] },
    { name: "초점이 있는 것 누르기", keys: ["Enter"] },
    { name: "위아래 줄로 옮기기", keys: ["↑", "↓"] },
    { name: "앞뒤 막대로 옮기기", keys: ["←", "→"] },
    { name: "상세 열기", keys: ["Enter"] },
    { name: "상세나 창 닫기", keys: ["Esc"] },
  ],
  legend: (
    <ul className="flex flex-col gap-2 text-body">
      <li>어긋남: 같은 훅에 이어서 또 막혔거나 규칙을 위반한 작업이다</li>
      <li>게이트의 막음은 아직 세지 않는다</li>
    </ul>
  ),
};
