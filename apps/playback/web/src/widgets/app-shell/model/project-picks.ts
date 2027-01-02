import type { ProjectPick } from "@/shared/api";

/** 줄이 보이는 꼴이다. `removed`는 방금 빼서 되돌릴 수 있는 것이다. */
export type PickLook = "added" | "not-added" | "removed";

export type PickPress = {
  project: ProjectPick;
  /** 누르기 전의 꼴이다. 저장될 때까지, 그리고 실패하면 이 꼴로 둔다. */
  from: PickLook;
  isSaved: boolean;
};

export type PickFilter = {
  search: string;
  isAddedShown: boolean;
};

export type PickedRow = {
  project: ProjectPick;
  press: PickPress | undefined;
  /** 서버의 목록에서 빠졌으면 기록도 없는 것이다. */
  hasRecords: boolean;
};

/** 누른 줄은 누를 때의 날로 세워, 목록이 바뀌어도 자리가 그대로다. */
const orderDayOf = ({ project, press }: PickedRow) =>
  (press?.project ?? project).lastDay ?? "";

const matching = (projects: ProjectPick[], search: string) => {
  const text = search.trim().toLowerCase();

  return projects.filter(({ name, folder }) =>
    [name, folder].some((value) => value.toLowerCase().includes(text)),
  );
};

/** 누른 줄은 찾는 글이나 보일 것에 맞지 않아도, 서버의 목록에서 빠져도 남긴다. */
export const pickRows = (
  projects: ProjectPick[],
  presses: PickPress[],
  { search, isAddedShown }: PickFilter,
): PickedRow[] => {
  const pressedKeys = new Set(presses.map(({ project }) => project.key));
  const shown = matching(projects, search)
    .filter(
      ({ key, isAdded }) => isAdded === isAddedShown && !pressedKeys.has(key),
    )
    .map((project) => ({
      project,
      press: undefined,
      hasRecords: project.lastDay !== null,
    }));
  const held = presses.map((press) => {
    const listed = projects.find(({ key }) => key === press.project.key);

    return {
      project: listed ?? { ...press.project, isAdded: false },
      press,
      hasRecords: listed !== undefined && listed.lastDay !== null,
    };
  });

  return [...shown, ...held].toSorted(
    (one, other) =>
      orderDayOf(other).localeCompare(orderDayOf(one)) ||
      one.project.key.localeCompare(other.project.key),
  );
};

export const pickCounts = (projects: ProjectPick[], search: string) => {
  const found = matching(projects, search);
  const added = found.filter(({ isAdded }) => isAdded).length;

  return { added, notAdded: found.length - added };
};

export const pickLook = ({ project, press }: PickedRow): PickLook => {
  if (press && !press.isSaved) return press.from;
  if (project.isAdded) return "added";

  return press?.from === "added" ? "removed" : "not-added";
};

/** 저장한 뒤에 다른 탭이 되돌렸으면 아니다. */
const isPressApplied = ({ project, press }: PickedRow): boolean =>
  press !== undefined &&
  press.isSaved &&
  project.isAdded === (press.from !== "added");

/** 뺀 뒤에 기록이 없어 다시 추가할 수 없는 줄이다. */
export const isGone = (row: PickedRow): boolean =>
  pickLook(row) === "removed" && !row.hasRecords;

/** 저장된 줄에 쓰는 글이다. 쓸 것이 없으면 `null`이다. */
export const savedWords = (row: PickedRow): string | null => {
  if (isGone(row)) return "뺐어요. 기록이 없어 다시 추가할 수 없어요.";
  if (!isPressApplied(row)) return null;

  return row.project.isAdded
    ? "메뉴에 추가했어요."
    : "뺐어요. 기록은 그대로 있어요.";
};

const NEW_PROJECT_LINE = "새 프로젝트는 작업 기록이 생기면 여기에 나와요.";

/** 보일 줄이 하나도 없을 때의 글이다. */
export const noPickWords = (
  projects: ProjectPick[],
  { search, isAddedShown }: PickFilter,
): { title: string; lines: string[] } => {
  if (projects.length === 0) {
    return { title: "찾은 프로젝트가 없어요", lines: [NEW_PROJECT_LINE] };
  }
  if (search.trim() !== "") {
    return { title: "찾는 프로젝트가 없어요", lines: [] };
  }

  return isAddedShown
    ? { title: "추가한 프로젝트가 없어요", lines: [] }
    : {
        title: "찾은 프로젝트를 모두 추가했어요",
        lines: [NEW_PROJECT_LINE],
      };
};
