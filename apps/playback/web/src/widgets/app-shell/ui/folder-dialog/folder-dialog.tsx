import { Folder } from "lucide-react";
import { useState } from "react";

import { Dialog } from "@/shared/ui/dialog";

import type { ReadFolders } from "../../model/read-folders";
import { FolderList } from "../folder-list";
import { RailButton } from "../rail-button";

export const FolderDialog = ({ folders }: { folders: ReadFolders }) => {
  const [isOpen, setIsOpen] = useState(false);
  const title = `읽은 폴더 ${folders.items.length}개`;

  return (
    <>
      <RailButton
        label={title}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        <Folder />
      </RailButton>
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
