import type { ComponentProps } from "react";

import {
  dashboardLink,
  harnessLink,
  ProjectShell,
  screenLink,
} from "@/widgets/app-shell";

import type { DashboardSearch } from "../../model/dashboard-search";
import { useDashboardAddress } from "../../model/use-dashboard-address";

interface DashboardShellProps
  extends
    Pick<
      ComponentProps<typeof ProjectShell>,
      | "projects"
      | "currentProject"
      | "unopened"
      | "headSlot"
      | "children"
      | "onListRetry"
    >,
    Pick<DashboardSearch, "days"> {}

export const DashboardShell = ({ days, ...shell }: DashboardShellProps) => {
  const { missing, linkHrefOf, openLink, dismissMissing } =
    useDashboardAddress();

  const projectLink = (project: string) =>
    screenLink({ project, screen: "timeline" });

  return (
    <ProjectShell
      {...shell}
      overview="dashboard"
      tabs={[]}
      missing={missing}
      keyGuide={KEY_GUIDE}
      dashboardHref={linkHrefOf(dashboardLink({ days }))}
      harnessHref={linkHrefOf(harnessLink({ days }))}
      hrefOf={(project) => linkHrefOf(projectLink(project))}
      onDashboardOpen={() => openLink(dashboardLink({ days }))}
      onHarnessOpen={() => openLink(harnessLink({ days }))}
      onProjectOpen={(project) => openLink(projectLink(project))}
      onTabOpen={ignoreTab}
      onMissingClose={dismissMissing}
    />
  );
};

const ignoreTab = () => {};

const KEY_GUIDE = {
  keys: [
    { name: "다음 단추로 옮기기", keys: ["Tab"] },
    { name: "초점이 있는 것 누르기", keys: ["Enter"] },
    { name: "창 닫기", keys: ["Esc"] },
  ],
};
