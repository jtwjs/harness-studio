import { Folder } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Dialog } from "@/shared/ui/dialog";

import type { ReadFolders } from "../../model/read-folders";
import { RailButton } from "../rail-button";
import { UnreadFolderList } from "../unread-folder-list";

interface FolderDialogProps {
  folders: ReadFolders;
  children?: ReactNode;
}

export const FolderDialog = ({ folders, children }: FolderDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { items, unread, note } = folders;
  const title = [
    `읽은 폴더 ${items.length}개`,
    ...(unread.length > 0 ? [`못 읽은 폴더 ${unread.length}개`] : []),
  ].join(", ");

  return (
    <>
      <RailButton
        label={title}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        <Folder />
        {unread.length > 0 && (
          <span className="absolute top-0.5 right-0 flex h-4 min-w-4 items-center justify-center rounded-md bg-rail-on px-1 text-label font-semibold text-on-rail-on">
            {unread.length}
          </span>
        )}
      </RailButton>
      <Dialog
        title={title}
        closeLabel="읽은 폴더 닫기"
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        {unread.length > 0 && <UnreadFolderList folders={unread} />}
        <FolderList items={items} note={note} />
        {children}
      </Dialog>
    </>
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
