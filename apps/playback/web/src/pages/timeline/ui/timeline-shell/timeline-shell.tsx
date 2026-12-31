import type { ComponentProps } from "react";

import { ProjectShell, screenTabs } from "@/widgets/app-shell";

import { useTimelineAddress } from "../../model/use-timeline-address";
import { LegendEntry } from "../legend-entry";

interface TimelineShellProps extends Pick<
  ComponentProps<typeof ProjectShell>,
  | "projects"
  | "currentProject"
  | "title"
  | "detail"
  | "children"
  | "onListRetry"
> {
  /** [작업]이 이어받을 날이다. 아직 모르면 없다. */
  day: string | undefined;
}

export const TimelineShell = ({
  currentProject,
  day,
  ...shell
}: TimelineShellProps) => {
  const {
    missing,
    hrefOf,
    worksHrefOf,
    openProject,
    openWorks,
    dismissMissing,
  } = useTimelineAddress();

  const openTab = (tab: string) => {
    if (currentProject === null) return;
    if (tab === "works") openWorks(currentProject, day);
    else openProject(currentProject);
  };

  return (
    <ProjectShell
      {...shell}
      currentProject={currentProject}
      tabs={
        currentProject === null
          ? []
          : screenTabs("timeline", {
              timeline: hrefOf(currentProject),
              works: worksHrefOf(currentProject, day),
            })
      }
      missing={missing}
      keyGuide={KEY_GUIDE}
      hrefOf={hrefOf}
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
        <LegendEntry kind="commit" />
      </li>
      <li>
        <LegendEntry kind="merged" />
      </li>
      <li>게이트의 막음은 아직 세지 않는다</li>
    </ul>
  ),
};
