import type { ReactNode, Ref } from "react";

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
  /** 연 프로젝트가 없을 때의 화면 이름이다. */
  title?: string;
  tabs: ScreenTab[];
  /** 머리 띠의 오른쪽 자리다. */
  headSlot?: ReactNode;
  notice?: ReactNode;
  /** 초점을 본문으로 보낼 때 쓴다. */
  mainRef?: Ref<HTMLElement>;
  children: ReactNode;
  /** 아직 받지 못했으면 `null`이다. */
  folders: ReadFolders | null;
  /** 「읽은 폴더」 창의 목록 아래 자리다. 창을 열어야 그린다. */
  folderSlot?: ReactNode;
  /** `id`는 고른 것을 가른다. 바뀌면 닫을 때 초점이 돌아갈 자리도 바뀐다. */
  detail?: {
    id: string;
    /** 본문에서 고른 것의 DOM id다. 앞뒤로 넘긴 뒤 닫아도 초점이 고른 것으로 간다. */
    ownerId?: string;
    content: ReactNode;
    onClose: () => void;
  };
  onProjectOpen: (key: string) => void;
  onTabOpen: (key: string) => void;
  onKeyGuideOpen: () => void;
}

export const AppShell = ({
  projects,
  currentProject,
  title = "프로젝트 없음",
  tabs,
  headSlot,
  notice,
  mainRef,
  children,
  folders,
  folderSlot,
  detail,
  onProjectOpen,
  onTabOpen,
  onKeyGuideOpen,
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
        folderSlot={folderSlot}
        inert={isCovered}
        onProjectOpen={onProjectOpen}
        onKeyGuideOpen={onKeyGuideOpen}
      />
      <main
        ref={mainRef}
        tabIndex={-1}
        inert={isCovered}
        className="isolate flex min-w-0 flex-1 flex-col outline-none"
      >
        <ScreenHead
          title={projects ? (currentName ?? title) : null}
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
          ownerId={detail.ownerId}
          isCovering={isCovered}
          onClose={detail.onClose}
        >
          {detail.content}
        </DetailPanel>
      )}
    </div>
  );
};
