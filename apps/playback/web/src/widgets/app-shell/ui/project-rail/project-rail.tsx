import {
  Cable,
  CircleQuestionMark,
  Folder,
  FolderGit2,
  Plus,
} from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";
import { PlaybackLogo } from "@/shared/ui/playback-logo";
import { Skeleton } from "@/shared/ui/skeleton";

import { type Overview, OVERVIEW_NAMES } from "../../config/overview";
import { openInApp } from "../../lib/open-in-app";
import { folderCountWords, type ReadFolders } from "../../model/read-folders";
import type { ShellProject } from "../../model/shell-link";
import { RailButton } from "../rail-button";
import { RailItem } from "../rail-item";

/** 넓힌 메뉴에서 뼈대 막대의 폭(px)이다. */
const PROJECT_BARS = [96, 120, 72];
const FOLDER_BAR = 104;

interface ProjectRailProps {
  isWidened: boolean;
  projects: ShellProject[] | null;
  /** 보일 프로젝트가 없을 때 그 자리에 쓰는 글이다. */
  projectNote: string | undefined;
  currentProject: string | null;
  dashboardHref: string;
  harnessHref: string;
  /** 프로젝트를 고르지 않은 화면을 열었을 때만 준다. */
  overview: Overview | undefined;
  /** 받는 중이면 `null`이고, 받지 못했으면 `undefined`다. */
  folders: ReadFolders | null | undefined;
  isFolderOpen: boolean;
  isPickerOpen: boolean;
  isPickerLocked: boolean;
  inert?: boolean;
  onDashboardOpen: () => void;
  onHarnessOpen: () => void;
  onProjectOpen: (key: string) => void;
  onPickerOpen: () => void;
  onFolderOpen: () => void;
  onKeyGuideOpen: () => void;
}

export const ProjectRail = ({
  isWidened,
  projects,
  projectNote,
  currentProject,
  dashboardHref,
  harnessHref,
  overview,
  folders,
  isFolderOpen,
  isPickerOpen,
  isPickerLocked,
  inert,
  onDashboardOpen,
  onHarnessOpen,
  onProjectOpen,
  onPickerOpen,
  onFolderOpen,
  onKeyGuideOpen,
}: ProjectRailProps) => (
  <div
    inert={inert}
    className={cn(
      "flex shrink-0 flex-col bg-rail",
      isWidened ? "w-52" : "w-14",
    )}
  >
    <nav aria-label="프로젝트" className="flex min-h-0 flex-1 flex-col pt-3">
      <div className="flex flex-col gap-1 px-2">
        <RailLink
          isWidened={isWidened}
          icon={<PlaybackLogo />}
          name={OVERVIEW_NAMES.dashboard}
          href={dashboardHref}
          isCurrent={overview === "dashboard"}
          className="[&_svg]:size-5"
          onOpen={onDashboardOpen}
        />
        <RailLink
          isWidened={isWidened}
          icon={<Cable />}
          name={OVERVIEW_NAMES.harness}
          short="H"
          href={harnessHref}
          isCurrent={overview === "harness"}
          onOpen={onHarnessOpen}
        />
      </div>
      {(projects?.length !== 0 || projectNote) && (
        <>
          <div className="mx-3 mt-2 h-px shrink-0 bg-rail-line" />
          {isWidened && (
            <div className="mt-2 flex h-6 shrink-0 items-center px-5 text-label text-rail-mute">
              프로젝트
            </div>
          )}
        </>
      )}
      <div
        className={cn(
          "flex min-h-0 flex-col gap-1 overflow-y-auto pb-3 pl-2 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-xs [&::-webkit-scrollbar-thumb]:bg-rail-mute",
          isWidened ? "pt-1" : "pt-2",
        )}
      >
        {projects
          ? projects.map(({ key, hasRecords, ...project }) => (
              <RailLink
                key={key}
                {...project}
                isWidened={isWidened}
                icon={<FolderGit2 />}
                note={hasRecords ? undefined : "기록 없음"}
                isCurrent={key === currentProject}
                onOpen={() => onProjectOpen(key)}
              />
            ))
          : PROJECT_BARS.map((bar) => (
              <RailSkeleton key={bar} isWidened={isWidened} bar={bar} />
            ))}
        {isWidened && projectNote && (
          <p className="px-3 text-label text-rail-mute">{projectNote}</p>
        )}
      </div>
      <div className="flex flex-1 flex-col px-3">
        <OverflowLine />
      </div>
    </nav>
    <div className="flex shrink-0 flex-col gap-1 px-2 pt-2 pb-3">
      <RailButton
        isWidened={isWidened}
        icon={<Plus />}
        name="프로젝트 추가"
        aria-haspopup="dialog"
        aria-expanded={isPickerOpen}
        aria-disabled={isPickerLocked}
        onClick={isPickerLocked ? undefined : onPickerOpen}
      />
      {folders === null && (
        <RailSkeleton isWidened={isWidened} bar={FOLDER_BAR} />
      )}
      {folders && (
        <FolderButton
          isWidened={isWidened}
          folders={folders}
          isOpen={isFolderOpen}
          onOpen={onFolderOpen}
        />
      )}
      <RailButton
        isWidened={isWidened}
        icon={<CircleQuestionMark />}
        name="도움말"
        shrunkName="키 조작 안내"
        onClick={onKeyGuideOpen}
      />
    </div>
  </div>
);

/** 위 목록이 넘칠 때만 선이 보인다. 남는 자리가 있으면 그 높이의 칸이 1px 내려와 선을 가린다. */
const OverflowLine = () => (
  <>
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-x-0 top-px h-full bg-rail" />
    </div>
    <div className="h-px shrink-0 bg-rail-line" />
  </>
);

interface RailLinkProps extends Pick<
  ComponentProps<typeof RailItem>,
  | "isWidened"
  | "icon"
  | "name"
  | "short"
  | "parentFolder"
  | "note"
  | "className"
> {
  href: string;
  isCurrent: boolean;
  onOpen: () => void;
}

const RailLink = ({
  href,
  isCurrent,
  className,
  onOpen,
  ...item
}: RailLinkProps) => (
  <RailItem
    {...item}
    className={cn(
      item.note && "text-rail-mute hover:text-rail-ink",
      isCurrent &&
        "bg-rail-on font-semibold text-on-rail-on hover:bg-rail-on hover:text-on-rail-on",
      className,
    )}
  >
    {(root) => (
      <a
        href={href}
        aria-current={isCurrent || undefined}
        onClick={(event) => openInApp(event, onOpen)}
        {...root}
      />
    )}
  </RailItem>
);

interface FolderButtonProps {
  isWidened: boolean;
  folders: ReadFolders;
  isOpen: boolean;
  onOpen: () => void;
}

const FolderButton = ({
  isWidened,
  folders,
  isOpen,
  onOpen,
}: FolderButtonProps) => {
  const label = folderCountWords(folders);
  const count = folders.unread.length;

  return (
    <RailButton
      isWidened={isWidened}
      icon={<Folder />}
      name="기록 폴더"
      shrunkName={label}
      badge={
        count > 0 ? { short: `${count}`, full: `못 읽음 ${count}` } : undefined
      }
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      onClick={onOpen}
    />
  );
};

interface RailSkeletonProps {
  isWidened: boolean;
  bar: number;
}

const RailSkeleton = ({ isWidened, bar }: RailSkeletonProps) => (
  <div
    className={cn(
      "flex h-9 shrink-0 items-center",
      isWidened ? "pl-3" : "w-10 justify-center",
    )}
  >
    <Skeleton width={isWidened ? bar : 20} className="bg-rail-open" />
  </div>
);
