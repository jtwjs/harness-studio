import type { ReactNode } from "react";

import { useIsWideWindow } from "@/shared/model/wide-window";

import type { ReadFolders } from "../../model/read-folders";
import type { ScreenTab, ShellProject } from "../../model/shell-link";
import { DetailPanel } from "../detail-panel";
import { ProjectRail } from "../project-rail";
import { ScreenHead } from "../screen-head";

interface AppShellProps {
  /** 아직 받지 못했으면 `null`이다. */
  projects: ShellProject[] | null;
  currentProject: string | null;
  tabs: ScreenTab[];
  /** 머리 띠의 오른쪽 자리다. */
  headSlot?: ReactNode;
  notice?: ReactNode;
  children: ReactNode;
  /** 아직 받지 못했으면 `null`이다. */
  folders: ReadFolders | null;
  /** `id`는 고른 것을 가른다. 바뀌면 닫을 때 초점이 돌아갈 자리도 바뀐다. */
  detail?: { id: string; content: ReactNode };
  onProjectOpen: (key: string) => void;
  onTabOpen: (key: string) => void;
  onKeyGuideOpen: () => void;
  onDetailClose: () => void;
}

export const AppShell = ({
  projects,
  currentProject,
  tabs,
  headSlot,
  notice,
  children,
  folders,
  detail,
  onProjectOpen,
  onTabOpen,
  onKeyGuideOpen,
  onDetailClose,
}: AppShellProps) => {
  const isWide = useIsWideWindow();
  const isCovered = detail !== undefined && !isWide;
  const currentName = projects?.find(({ key }) => key === currentProject)?.name;

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <ProjectRail
        projects={projects}
        currentProject={currentProject}
        folders={folders}
        inert={isCovered}
        onProjectOpen={onProjectOpen}
        onKeyGuideOpen={onKeyGuideOpen}
      />
      <main inert={isCovered} className="isolate flex min-w-0 flex-1 flex-col">
        <ScreenHead
          title={projects ? (currentName ?? "프로젝트 없음") : null}
          tabs={tabs}
          onTabOpen={onTabOpen}
        >
          {headSlot}
        </ScreenHead>
        <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3 *:shrink-0 wide:px-6">
          {notice}
          {children}
        </div>
      </main>
      {detail && (
        <DetailPanel
          detailId={detail.id}
          isCovering={isCovered}
          onClose={onDetailClose}
        >
          {detail.content}
        </DetailPanel>
      )}
    </div>
  );
};
