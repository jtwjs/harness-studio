import { CircleQuestionMark, Contrast } from "lucide-react";
import type { ReactNode } from "react";

import { useTheme } from "@/shared/model/theme";
import { useIsWideWindow } from "@/shared/model/wide-window";
import { IconButton } from "@/shared/ui/icon-button";

import type { ReadFolders } from "../../model/read-folders";
import { DetailPanel } from "../detail-panel";
import { SideNav } from "../side-nav";

interface AppShellProps {
  title: string;
  notice?: ReactNode;
  children: ReactNode;
  /** `id`는 고른 것을 가른다. 바뀌면 닫을 때 초점이 돌아갈 자리도 바뀐다. */
  detail?: { id: string; content: ReactNode };
  rulesHref: string;
  /** 받는 동안은 `null`이다. */
  folders: ReadFolders | null;
  onRulesOpen: () => void;
  onKeyGuideOpen: () => void;
  onDetailClose: () => void;
}

export const AppShell = ({
  title,
  notice,
  children,
  detail,
  rulesHref,
  folders,
  onRulesOpen,
  onKeyGuideOpen,
  onDetailClose,
}: AppShellProps) => {
  const isWide = useIsWideWindow();
  const { toggleTheme } = useTheme();
  const isCovered = detail !== undefined && !isWide;

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <SideNav
        rulesHref={rulesHref}
        folders={folders}
        isWide={isWide}
        inert={isCovered}
        onRulesOpen={onRulesOpen}
      />
      <main
        inert={isCovered}
        className="relative isolate flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 *:shrink-0"
      >
        <div className="flex items-center gap-2">
          <h1 className="min-w-0 flex-1 text-title text-ink">{title}</h1>
          <IconButton label="키 조작 안내" onClick={onKeyGuideOpen}>
            <CircleQuestionMark />
          </IconButton>
          <IconButton label="밝은 판과 어두운 판 바꾸기" onClick={toggleTheme}>
            <Contrast />
          </IconButton>
        </div>
        {notice}
        {children}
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
