import type { ComponentProps } from "react";

import { ProjectShell } from "@/widgets/app-shell";

import { useTimelineAddress } from "../../model/use-timeline-address";
import { LegendEntry } from "../legend-entry";

type TimelineShellProps = Pick<
  ComponentProps<typeof ProjectShell>,
  | "projects"
  | "currentProject"
  | "title"
  | "detail"
  | "children"
  | "onListRetry"
>;

export const TimelineShell = ({
  currentProject,
  ...shell
}: TimelineShellProps) => {
  const { missing, hrefOf, openProject, dismissMissing } = useTimelineAddress();

  return (
    <ProjectShell
      {...shell}
      currentProject={currentProject}
      tabs={
        currentProject === null
          ? []
          : [
              {
                key: "timeline",
                name: "타임라인",
                href: hrefOf(currentProject),
                isCurrent: true,
              },
            ]
      }
      missing={missing}
      keyGuide={KEY_GUIDE}
      hrefOf={hrefOf}
      onProjectOpen={openProject}
      onTabOpen={() => currentProject !== null && openProject(currentProject)}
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
    </ul>
  ),
};
