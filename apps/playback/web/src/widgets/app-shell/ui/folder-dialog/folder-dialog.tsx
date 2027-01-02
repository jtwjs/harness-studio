import type { ReactNode, RefObject } from "react";

import { Dialog } from "@/shared/ui/dialog";

import { folderCountWords, type ReadFolders } from "../../model/read-folders";
import { UnreadFolderList } from "../unread-folder-list";

interface FolderDialogProps {
  folders: ReadFolders;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  open: boolean;
  children?: ReactNode;
  onOpenChange: (open: boolean) => void;
}

export const FolderDialog = ({
  folders,
  fallbackFocusRef,
  open,
  children,
  onOpenChange,
}: FolderDialogProps) => {
  const { items, unread, note } = folders;

  return (
    <Dialog
      title={folderCountWords(folders)}
      closeLabel="기록 폴더 닫기"
      fallbackFocusRef={fallbackFocusRef}
      open={open}
      onOpenChange={onOpenChange}
    >
      {unread.length > 0 && <UnreadFolderList folders={unread} />}
      <FolderList items={items} note={note} />
      {children}
    </Dialog>
  );
};

const FolderList = ({ items, note }: Pick<ReadFolders, "items" | "note">) => (
  <div className="flex flex-col gap-2">
    <ul className="flex flex-col gap-2">
      {items.map(({ name, path }) => (
        <li key={name}>
          <div className="text-label">{name}</div>
          <div className="font-mono text-value-small wrap-anywhere text-ink-mute">
            {path}
          </div>
        </li>
      ))}
    </ul>
    {note && <p className="text-label font-normal text-ink-mute">{note}</p>}
  </div>
);
