import { type ReactNode, type RefObject, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { useLetterKeys } from "@/shared/model/letter-keys";
import { useIsWideWindow } from "@/shared/model/wide-window";
import { Skeleton } from "@/shared/ui/skeleton";

import type { Overview } from "../../config/overview";
import { SHELL_EDGE } from "../../config/shell-edge";
import { openInApp } from "../../lib/open-in-app";
import type { ReadFolders } from "../../model/read-folders";
import { screenTitle } from "../../model/screen-title";
import type {
  ScreenKey,
  ScreenTab,
  ShellProject,
} from "../../model/shell-link";
import { ShellWindowsContext } from "../../model/shell-windows";
import { useMenuButtonFocus } from "../../model/use-menu-button-focus";
import { useShellMenu } from "../../model/use-shell-menu";
import { CoveringMenu } from "../covering-menu";
import { DetailPanel } from "../detail-panel";
import { FolderDialog } from "../folder-dialog";
import { ProjectPicker } from "../project-picker";
import { ProjectRail } from "../project-rail";
import { SideMenuButton } from "../side-menu-button";
import { ThemeButton } from "../theme-button";

interface AppShellProps {
  /** 아직 받지 못했으면 `null`이다. */
  projects: ShellProject[] | null;
  /** 보일 프로젝트가 없을 때 메뉴의 그 자리에 쓰는 글이다. */
  projectNote?: string;
  /** 추가한 목록을 못 읽어 「프로젝트 추가」를 누를 수 없다. */
  isPickerLocked?: boolean;
  currentProject: string | null;
  dashboardHref: string;
  harnessHref: string;
  /** 프로젝트를 고르지 않은 화면을 열었을 때만 준다. */
  overview?: Overview;
  /** 연 프로젝트가 없을 때의 화면 이름이다. 연 것을 받는 중이면 `null`이다. */
  title?: string | null;
  tabs: ScreenTab[];
  /** 머리 띠의 오른쪽 자리다. */
  headSlot?: ReactNode;
  notice?: ReactNode;
  /** 초점을 본문으로 보낼 때 쓴다. */
  mainRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** 받는 중이면 `null`이고, 받지 못했으면 `undefined`다. */
  folders: ReadFolders | null | undefined;
  /** 「기록 폴더」 창의 목록 아래 자리다. 창을 열어야 그린다. */
  folderSlot?: ReactNode;
  /** `id`는 고른 것을 가른다. 바뀌면 닫을 때 초점이 돌아갈 자리도 바뀐다. */
  detail?: {
    id: string;
    /** 본문에서 고른 것의 DOM id다. 앞뒤로 넘긴 뒤 닫아도 초점이 고른 것으로 간다. */
    ownerId?: string;
    content: ReactNode;
    onClose: () => void;
  };
  onDashboardOpen: () => void;
  onHarnessOpen: () => void;
  onProjectOpen: (key: string) => void;
  onTabOpen: (key: ScreenKey) => void;
  onKeyGuideOpen: () => void;
}

export const AppShell = ({
  projects,
  projectNote,
  isPickerLocked = false,
  currentProject,
  dashboardHref,
  harnessHref,
  overview,
  title,
  tabs,
  headSlot,
  notice,
  mainRef,
  children,
  folders,
  folderSlot,
  detail,
  onDashboardOpen,
  onHarnessOpen,
  onProjectOpen,
  onTabOpen,
  onKeyGuideOpen,
}: AppShellProps) => {
  const [isFolderOpen, setIsFolderOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const isWide = useIsWideWindow();
  const menu = useShellMenu();
  const menuButtonRef = useMenuButtonFocus();
  const isCovered = detail !== undefined && !isWide;

  const pressMenuByKey = ({ repeat }: KeyboardEvent) => {
    if (!repeat) menu.press();
  };

  useLetterKeys({ KeyM: isCovered ? undefined : pressMenuByKey });

  const openFolders = () => setIsFolderOpen(true);
  const openPicker = () => setIsPickerOpen(true);
  const openDashboardFromMenu = () => {
    menu.close();
    onDashboardOpen();
  };
  const openHarnessFromMenu = () => {
    menu.close();
    onHarnessOpen();
  };
  const openProjectFromMenu = (key: string) => {
    menu.close();
    onProjectOpen(key);
  };
  const rail = {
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
  };

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <ProjectRail
        {...rail}
        isWidened={menu.isWidened}
        inert={isCovered}
        onDashboardOpen={onDashboardOpen}
        onHarnessOpen={onHarnessOpen}
        onProjectOpen={onProjectOpen}
        onPickerOpen={openPicker}
        onFolderOpen={openFolders}
        onKeyGuideOpen={onKeyGuideOpen}
      />
      <CoveringMenu
        open={menu.isCovering}
        onClose={menu.close}
        onClosed={menu.onClosed}
      >
        <ProjectRail
          {...rail}
          isWidened
          onDashboardOpen={openDashboardFromMenu}
          onHarnessOpen={openHarnessFromMenu}
          onProjectOpen={openProjectFromMenu}
          onPickerOpen={() => menu.closeThen(openPicker)}
          onFolderOpen={() => menu.closeThen(openFolders)}
          onKeyGuideOpen={() => menu.closeThen(onKeyGuideOpen)}
        />
      </CoveringMenu>
      <ProjectPicker
        fallbackFocusRef={mainRef}
        open={isPickerOpen}
        onOpenChange={setIsPickerOpen}
      />
      {folders && (
        <FolderDialog
          folders={folders}
          fallbackFocusRef={mainRef}
          open={isFolderOpen}
          onOpenChange={setIsFolderOpen}
        >
          {folderSlot}
        </FolderDialog>
      )}
      <main
        ref={mainRef}
        tabIndex={-1}
        inert={isCovered}
        className="isolate flex min-w-0 flex-1 flex-col outline-none"
      >
        <ScreenHead
          title={screenTitle({ overview, projects, currentProject, title })}
          menuButton={
            <SideMenuButton
              ref={menuButtonRef}
              isWidened={menu.isWidened}
              onPress={menu.press}
            />
          }
          tabs={tabs}
          onTabOpen={onTabOpen}
        >
          {headSlot}
        </ScreenHead>
        <div
          className={cn(
            "relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-3 *:shrink-0",
            SHELL_EDGE,
          )}
        >
          {notice}
          <ShellWindowsContext value={{ openPicker, openFolders }}>
            {children}
          </ShellWindowsContext>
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

interface ScreenHeadProps {
  /** 아직 받지 못했으면 `null`이다. */
  title: string | null;
  menuButton: ReactNode;
  tabs: ScreenTab[];
  children?: ReactNode;
  onTabOpen: (key: ScreenKey) => void;
}

const ScreenHead = ({
  title,
  menuButton,
  tabs,
  children,
  onTabOpen,
}: ScreenHeadProps) => (
  <header
    className={cn(
      "flex shrink-0 flex-wrap border-b border-line-control bg-base-head wide:flex-nowrap",
      SHELL_EDGE,
    )}
  >
    <div className="mr-2 -ml-1.5 h-10.75 shrink-0 pt-2.75">{menuButton}</div>
    <h1 className="h-10.75 min-w-0 grow basis-1 truncate pt-3.25 text-title text-ink wide:grow-0 wide:basis-auto">
      {title ?? (
        <>
          <span className="sr-only">프로젝트를 받는 중</span>
          <Skeleton width={120} className="bg-line-strong" />
        </>
      )}
    </h1>
    {tabs.length > 0 && (
      <nav
        aria-label="화면"
        className="order-last flex h-10 w-full items-end gap-1 wide:order-none wide:ml-6 wide:h-auto wide:w-auto"
      >
        {tabs.map(({ key, ...tab }) => (
          <TabLink key={key} {...tab} onOpen={() => onTabOpen(key)} />
        ))}
      </nav>
    )}
    <div className="-mr-1.5 flex h-10.75 shrink-0 items-start gap-4 pt-2.75 wide:ml-auto">
      {children && (
        <div className="flex h-full items-center gap-2">{children}</div>
      )}
      <ThemeButton />
    </div>
  </header>
);

interface TabLinkProps extends Omit<ScreenTab, "key"> {
  onOpen: () => void;
}

const TabLink = ({ name, href, isCurrent, onOpen }: TabLinkProps) => (
  <a
    href={href}
    aria-current={isCurrent ? "page" : undefined}
    onClick={(event) => openInApp(event, onOpen)}
    className={cn(
      "flex w-24 shrink-0 justify-center rounded-t-xl border border-b-0 text-body focus-inset",
      isCurrent
        ? "relative -mb-px h-9 border-line-control bg-canvas pt-1.75 font-semibold text-ink"
        : "h-8 border-line-strong bg-base-none pt-1 text-ink-body hover:text-ink hover:underline",
    )}
  >
    {name}
  </a>
);
