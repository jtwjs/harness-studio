import type { ComponentProps } from "react";

import {
  dashboardLink,
  harnessLink,
  harnessTabs,
  ProjectShell,
  type ScreenKey,
  screenLink,
  screenTabs,
} from "@/widgets/app-shell";

import type { DevicesSearch } from "../../model/devices-search";
import { useDevicesAddress } from "../../model/use-devices-address";

interface DevicesShellProps
  extends
    Pick<
      ComponentProps<typeof ProjectShell>,
      | "projects"
      | "currentProject"
      | "overview"
      | "unopened"
      | "headSlot"
      | "detail"
      | "isListPending"
      | "children"
      | "onListRetry"
    >,
    Pick<DevicesSearch, "days"> {
  /** 기간의 마지막 날이다. 아직 모르면 없다. */
  day: string | undefined;
}

export const DevicesShell = ({
  currentProject,
  overview,
  days,
  day,
  ...shell
}: DevicesShellProps) => {
  const { missing, linkHrefOf, openLink, dismissMissing } = useDevicesAddress();

  const linkOf = (screen: ScreenKey) => {
    const search = screen === "devices" ? { days, day } : { day };

    return currentProject === null
      ? harnessLink(search)
      : screenLink({ project: currentProject, screen, search });
  };
  const projectLink = (project: string) =>
    screenLink({ project, screen: "devices", search: { days } });
  const projectTabs =
    currentProject === null
      ? []
      : screenTabs("devices", (screen) => linkHrefOf(linkOf(screen)));

  return (
    <ProjectShell
      {...shell}
      currentProject={currentProject}
      dashboardHref={linkHrefOf(dashboardLink({ days }))}
      harnessHref={linkHrefOf(harnessLink({ days }))}
      overview={overview}
      tabs={overview ? harnessTabs(linkHrefOf(linkOf("devices"))) : projectTabs}
      missing={missing}
      keyGuide={KEY_GUIDE}
      hrefOf={(project) => linkHrefOf(projectLink(project))}
      onDashboardOpen={() => openLink(dashboardLink({ days }))}
      onHarnessOpen={() => openLink(harnessLink({ days }))}
      onProjectOpen={(project) => openLink(projectLink(project))}
      onTabOpen={(screen) => openLink(linkOf(screen))}
      onMissingClose={dismissMissing}
    />
  );
};

const KEY_GUIDE = {
  keys: [
    { name: "다음 단추로 옮기기", keys: ["Tab"] },
    { name: "초점이 있는 것 누르기", keys: ["Enter"] },
    { name: "위아래 줄로 옮기기", keys: ["↑", "↓"] },
    { name: "훅이나 규칙 옮기기", keys: ["j", "k"] },
    { name: "장면 옮기기", keys: ["[", "]"] },
    { name: "앞뒤 막대로 옮기기", keys: ["←", "→"] },
    { name: "상세나 창 닫기", keys: ["Esc"] },
  ],
};
