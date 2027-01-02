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

export type PickedRow = { project: ProjectPick; press: PickPress | undefined };

const lastDayOf = ({ lastDay }: ProjectPick) => lastDay ?? "";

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
  const pressed = new Map(presses.map((press) => [press.project.key, press]));
  const shown = matching(projects, search).filter(
    ({ key, isAdded }) => isAdded === isAddedShown && !pressed.has(key),
  );
  const held = presses.map(
    ({ project }) =>
      projects.find(({ key }) => key === project.key) ?? {
        ...project,
        isAdded: false,
      },
  );

  return [...shown, ...held]
    .toSorted(
      (one, other) =>
        lastDayOf(other).localeCompare(lastDayOf(one)) ||
        one.key.localeCompare(other.key),
    )
    .map((project) => ({ project, press: pressed.get(project.key) }));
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
export const isPressApplied = ({ project, press }: PickedRow): boolean =>
  press !== undefined &&
  press.isSaved &&
  project.isAdded === (press.from !== "added");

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
