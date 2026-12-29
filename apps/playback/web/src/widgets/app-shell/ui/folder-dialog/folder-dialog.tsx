import { Folder } from "lucide-react";
import { useState } from "react";

import { Dialog } from "@/shared/ui/dialog";
import { IconButton } from "@/shared/ui/icon-button";

import type { ReadFolders } from "../../model/read-folders";
import { FolderList } from "../folder-list";

export const FolderDialog = ({ folders }: { folders: ReadFolders }) => {
  const [isOpen, setIsOpen] = useState(false);
  const title = `읽은 폴더 ${folders.items.length}개`;

  return (
    <>
      <IconButton
        label={title}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        className="size-8 border-transparent"
      >
        <Folder />
      </IconButton>
      <Dialog
        title={title}
        closeLabel="읽은 폴더 닫기"
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <FolderList {...folders} />
      </Dialog>
    </>
  );
};
