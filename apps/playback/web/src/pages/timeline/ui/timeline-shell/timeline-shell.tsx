import type { ComponentProps } from "react";

import {
  dashboardLink,
  harnessLink,
  ProjectShell,
  type ScreenKey,
  screenLink,
  screenTabs,
} from "@/widgets/app-shell";

import { useTimelineAddress } from "../../model/use-timeline-address";
import { LegendEntry } from "../legend-entry";

interface TimelineShellProps extends Pick<
  ComponentProps<typeof ProjectShell>,
  | "projects"
  | "currentProject"
  | "unopened"
  | "detail"
  | "children"
  | "onListRetry"
> {
  /** [작업]과 [장치]가 이어받을 날이다. 아직 모르면 없다. */
  day: string | undefined;
}

export const TimelineShell = ({
  currentProject,
  day,
  ...shell
}: TimelineShellProps) => {
  const { missing, hrefOf, linkHrefOf, openProject, openLink, dismissMissing } =
    useTimelineAddress();

  const tabLink = (project: string, screen: ScreenKey) =>
    screenLink({
      project,
      screen,
      search: screen === "timeline" ? {} : { day },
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
          : screenTabs("timeline", (screen) =>
              linkHrefOf(tabLink(currentProject, screen)),
            )
      }
      missing={missing}
      keyGuide={KEY_GUIDE}
      dashboardHref={linkHrefOf(dashboardLink())}
      harnessHref={linkHrefOf(harnessLink())}
      hrefOf={hrefOf}
      onDashboardOpen={() => openLink(dashboardLink())}
      onHarnessOpen={() => openLink(harnessLink())}
      onProjectOpen={openProject}
      onTabOpen={openTab}
      onMissingClose={dismissMissing}
    />
  );
};

const KEY_GUIDE = {
  keys: [
    { name: "다음 단추로 옮기기", keys: ["Tab"] },
    { name: "초점이 있는 것 누르기", keys: ["Enter"] },
    { name: "앞뒤 행동으로 옮기기", keys: ["←", "→"] },
    { name: "앞뒤 막힘으로 옮기기", keys: ["↑", "↓"] },
    { name: "보이는 길이 바꾸기", keys: ["Cmd +", "Cmd −"] },
    { name: "상세 열기", keys: ["Enter"] },
    { name: "상세나 창 닫기", keys: ["Esc"] },
  ],
  legend: (
    <ul className="flex flex-col gap-2 text-body">
      <li>
        <LegendEntry kind="length" />
      </li>
      <li>
        <LegendEntry kind="again" />
      </li>
      <li>
        <LegendEntry kind="check-blocked" />
      </li>
      <li>
        <LegendEntry kind="check-passed" />
      </li>
      <li>
        <LegendEntry kind="check-skipped" />
      </li>
      <li>
        <LegendEntry kind="commit" />
      </li>
      <li>
        <LegendEntry kind="merged" />
      </li>
    </ul>
  ),
};
