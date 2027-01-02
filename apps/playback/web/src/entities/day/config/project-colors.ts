const PROJECT_COLORS = [
  { fill: "bg-project-1", ink: "text-project-1" },
  { fill: "bg-project-2", ink: "text-project-2" },
  { fill: "bg-project-3", ink: "text-project-3" },
  { fill: "bg-project-4", ink: "text-project-4" },
  { fill: "bg-project-5", ink: "text-project-5" },
  { fill: "bg-project-6", ink: "text-project-6" },
];
const GRAY = { fill: "bg-state-neutral", ink: "text-state-neutral" };

/** 여섯 색이 다 쓰여 색을 받지 못한 프로젝트는 `null`이고 회색이다. */
const colorOf = (colorIndex: number | null) =>
  (colorIndex === null ? undefined : PROJECT_COLORS[colorIndex]) ?? GRAY;

export const projectFill = (colorIndex: number | null): string =>
  colorOf(colorIndex).fill;

/** `svg` 안에서 `currentColor`로 쓴다. 글자에는 쓰지 않는다. */
export const projectInk = (colorIndex: number | null): string =>
  colorOf(colorIndex).ink;
