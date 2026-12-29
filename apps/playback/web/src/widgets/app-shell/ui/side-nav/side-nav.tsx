import { Book, List } from "lucide-react";
import type { MouseEvent } from "react";

import { Skeleton } from "@/shared/ui/skeleton";

import type { ReadFolders } from "../../model/read-folders";
import { FolderDialog } from "../folder-dialog";
import { FolderDisclosure } from "../folder-disclosure";

interface SideNavProps {
  rulesHref: string;
  /** 받는 동안은 `null`이다. */
  folders: ReadFolders | null;
  isWide: boolean;
  inert: boolean;
  onRulesOpen: () => void;
}

export const SideNav = ({
  rulesHref,
  folders,
  isWide,
  inert,
  onRulesOpen,
}: SideNavProps) => {
  const openRules = (event: MouseEvent) => {
    const isForBrowser =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (isForBrowser) return;
    event.preventDefault();
    onRulesOpen();
  };

  return (
    <nav
      aria-label="화면"
      inert={inert}
      className="relative flex w-12 shrink-0 flex-col items-center gap-2 overflow-y-auto border-r border-line bg-surface px-2 py-3 *:shrink-0 wide:w-40 wide:items-stretch wide:gap-1"
    >
      <div className="flex size-8 items-center justify-center text-heading wide:block wide:h-auto wide:w-full wide:px-3 wide:pt-1 wide:pb-3 wide:text-ink">
        <Book aria-hidden className="size-4 stroke-[1.5] wide:hidden" />
        <span className="max-wide:sr-only">모든 레포</span>
      </div>
      <a
        href={rulesHref}
        aria-current="page"
        onClick={openRules}
        className="relative flex size-8 items-center justify-center overflow-hidden rounded-lg bg-accent-soft text-body font-medium text-ink before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent wide:w-full wide:justify-start wide:px-3"
      >
        <List aria-hidden className="size-4 stroke-[1.5] wide:hidden" />
        <span className="max-wide:sr-only">규칙</span>
      </a>
      <div className="mt-auto">
        <FolderSlot folders={folders} isWide={isWide} />
      </div>
    </nav>
  );
};

const FolderSlot = ({
  folders,
  isWide,
}: Pick<SideNavProps, "folders" | "isWide">) => {
  if (!folders) {
    return (
      <div className="flex h-8 items-center wide:px-3">
        <Skeleton width={isWide ? 80 : 16} />
      </div>
    );
  }

  return isWide ? (
    <FolderDisclosure folders={folders} />
  ) : (
    <FolderDialog folders={folders} />
  );
};
