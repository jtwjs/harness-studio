import { Folder } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Dialog } from "@/shared/ui/dialog";

import type { ReadFolders } from "../../model/read-folders";
import { RailButton } from "../rail-button";
import { UnreadFolderList } from "../unread-folder-list";

interface FolderDialogProps {
  isWidened: boolean;
  folders: ReadFolders;
  children?: ReactNode;
}

export const FolderDialog = ({
  isWidened,
  folders,
  children,
}: FolderDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { items, unread, note } = folders;
  const title = [
    `읽은 폴더 ${items.length}개`,
    ...(unread.length > 0 ? [`못 읽은 폴더 ${unread.length}개`] : []),
  ].join(", ");

  return (
    <>
      <RailButton
        isWidened={isWidened}
        icon={<Folder />}
        name="읽은 폴더"
        shrunkName={title}
        badge={
          unread.length > 0
            ? { short: `${unread.length}`, full: `못 읽음 ${unread.length}` }
            : undefined
        }
        aria-label={title}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      />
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
