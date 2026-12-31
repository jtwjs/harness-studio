import { CircleQuestionMark, Contrast } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { useTheme } from "@/shared/model/theme";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tooltip } from "@/shared/ui/tooltip";

import { openInApp } from "../../lib/open-in-app";
import type { ReadFolders } from "../../model/read-folders";
import type { ShellProject } from "../../model/shell-link";
import { FolderDialog } from "../folder-dialog";
import { RailButton } from "../rail-button";

const LOADING_ROWS = ["first", "second", "third"];

interface ProjectRailProps {
  projects: ShellProject[] | null;
  currentProject: string | null;
  /** 받는 중이면 `null`이고, 받지 못했으면 `undefined`다. */
  folders: ReadFolders | null | undefined;
  folderSlot?: ReactNode;
  inert: boolean;
  onProjectOpen: (key: string) => void;
  onKeyGuideOpen: () => void;
}

export const ProjectRail = ({
  projects,
  currentProject,
  folders,
  folderSlot,
  inert,
  onProjectOpen,
  onKeyGuideOpen,
}: ProjectRailProps) => {
  const { toggleTheme } = useTheme();

  return (
    <div inert={inert} className="flex w-14 shrink-0 flex-col bg-rail">
      <nav
        aria-label="프로젝트"
        className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col items-center gap-1 overflow-y-auto py-3 *:shrink-0"
      >
        {projects
          ? projects.map(({ key, ...project }) => (
              <ProjectLink
                key={key}
                {...project}
                isCurrent={key === currentProject}
                onOpen={() => onProjectOpen(key)}
              />
            ))
          : LOADING_ROWS.map((row) => <RailSkeleton key={row} />)}
      </nav>
      <div className="flex shrink-0 flex-col items-center gap-1 pt-1 pb-3">
        {folders === null && <RailSkeleton />}
        {folders && <FolderDialog folders={folders}>{folderSlot}</FolderDialog>}
        <RailButton label="키 조작 안내" onClick={onKeyGuideOpen}>
          <CircleQuestionMark />
        </RailButton>
        <RailButton label="밝은 판과 어두운 판 바꾸기" onClick={toggleTheme}>
          <Contrast />
        </RailButton>
      </div>
    </div>
  );
};

interface ProjectLinkProps extends Omit<ShellProject, "key"> {
  isCurrent: boolean;
  onOpen: () => void;
}

const ProjectLink = ({
  name,
  short,
  href,
  isCurrent,
  onOpen,
}: ProjectLinkProps) => (
  <Tooltip
    side="right"
    content={<span className="font-semibold text-ink">{name}</span>}
  >
    <a
      href={href}
      aria-label={name}
      aria-current={isCurrent || undefined}
      onClick={(event) => openInApp(event, onOpen)}
      className={cn(
        "flex h-9 w-10 items-center justify-center rounded-lg font-mono text-value-small font-semibold transition-colors focus-visible:outline-rail-focus",
        isCurrent
          ? "bg-rail-on text-on-rail-on"
          : "text-rail-ink hover:bg-rail-open",
      )}
    >
      {short}
    </a>
  </Tooltip>
);

const RailSkeleton = () => (
  <div className="flex h-9 items-center">
    <Skeleton width={20} className="bg-rail-open" />
  </div>
);
