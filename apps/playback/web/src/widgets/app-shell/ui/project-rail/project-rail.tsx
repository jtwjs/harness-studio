import { CircleQuestionMark } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tooltip } from "@/shared/ui/tooltip";

import { HARNESS_NAME } from "../../config/harness";
import { openInApp } from "../../lib/open-in-app";
import type { ReadFolders } from "../../model/read-folders";
import type { ShellProject } from "../../model/shell-link";
import { FolderDialog } from "../folder-dialog";
import { RailButton } from "../rail-button";

const LOADING_ROWS = ["first", "second", "third"];

interface ProjectRailProps {
  projects: ShellProject[] | null;
  currentProject: string | null;
  harnessHref: string;
  isHarness: boolean;
  /** 받는 중이면 `null`이고, 받지 못했으면 `undefined`다. */
  folders: ReadFolders | null | undefined;
  folderSlot?: ReactNode;
  inert: boolean;
  onHarnessOpen: () => void;
  onProjectOpen: (key: string) => void;
  onKeyGuideOpen: () => void;
}

export const ProjectRail = ({
  projects,
  currentProject,
  harnessHref,
  isHarness,
  folders,
  folderSlot,
  inert,
  onHarnessOpen,
  onProjectOpen,
  onKeyGuideOpen,
}: ProjectRailProps) => (
  <div inert={inert} className="flex w-14 shrink-0 flex-col bg-rail">
    <nav
      aria-label="프로젝트"
      className="flex min-h-0 flex-1 flex-col items-center pt-3"
    >
      <ProjectLink
        name={HARNESS_NAME}
        short="H"
        href={harnessHref}
        isCurrent={isHarness}
        onOpen={onHarnessOpen}
      />
      {projects?.length !== 0 && (
        <div className="mt-2 h-px w-6 shrink-0 bg-rail-line" />
      )}
      <div className="flex min-h-0 w-full flex-1 [scrollbar-width:none] flex-col items-center gap-1 overflow-y-auto pt-2 pb-3 *:shrink-0">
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
      </div>
    </nav>
    <div className="flex shrink-0 flex-col items-center gap-1 pt-1 pb-3">
      {folders === null && <RailSkeleton />}
      {folders && <FolderDialog folders={folders}>{folderSlot}</FolderDialog>}
      <RailButton label="키 조작 안내" onClick={onKeyGuideOpen}>
        <CircleQuestionMark />
      </RailButton>
    </div>
  </div>
);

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
        "flex h-9 w-10 shrink-0 items-center justify-center rounded-lg font-mono text-value-small font-semibold transition-colors focus-visible:outline-rail-focus",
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
