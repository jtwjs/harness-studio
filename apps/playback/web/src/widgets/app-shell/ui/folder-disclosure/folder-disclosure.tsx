import { useState } from "react";

import { Disclosure } from "@/shared/ui/disclosure";

import type { ReadFolders } from "../../model/read-folders";
import { FolderList } from "../folder-list";

export const FolderDisclosure = ({ folders }: { folders: ReadFolders }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {isOpen && (
        <div className="px-3 pt-1 pb-2">
          <FolderList {...folders} />
        </div>
      )}
      <Disclosure aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        읽은 폴더 {folders.items.length}개
      </Disclosure>
    </>
  );
};
