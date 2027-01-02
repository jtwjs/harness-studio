import { useState } from "react";

import type { ProjectPick } from "@/shared/api";

import type { PickFilter, PickLook, PickPress } from "./project-picks";

/** 찾는 글이나 보일 것을 바꾸면 저장된 줄만 놓아 준다. 저장 중이거나 실패한 줄은 남는다. */
export const usePickView = () => {
  const [filter, setFilter] = useState<PickFilter>({
    search: "",
    isAddedShown: false,
  });
  const [presses, setPresses] = useState<PickPress[]>([]);

  const changeFilter = (change: Partial<PickFilter>) => {
    setFilter((prev) => ({ ...prev, ...change }));
    setPresses((prev) => prev.filter(({ isSaved }) => !isSaved));
  };
  const holdPressed = (project: ProjectPick, from: PickLook) =>
    setPresses((prev) => [
      ...prev.filter((press) => press.project.key !== project.key),
      { project, from, isSaved: false },
    ]);
  const markSaved = (key: string) =>
    setPresses((prev) =>
      prev.map((press) =>
        press.project.key === key ? { ...press, isSaved: true } : press,
      ),
    );

  return { filter, presses, changeFilter, holdPressed, markSaved };
};
