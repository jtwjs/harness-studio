const PROJECT_FILLS = [
  "bg-project-1",
  "bg-project-2",
  "bg-project-3",
  "bg-project-4",
  "bg-project-5",
  "bg-project-6",
];

/** 여섯 색이 다 쓰여 색을 받지 못한 프로젝트는 `null`이고 회색이다. */
export const projectFill = (colorIndex: number | null): string =>
  (colorIndex === null ? undefined : PROJECT_FILLS[colorIndex]) ??
  "bg-state-neutral";
