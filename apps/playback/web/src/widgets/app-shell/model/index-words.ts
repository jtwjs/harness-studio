import type { StatusResponse } from "@/shared/api";
import { formatCount } from "@/shared/lib/format-count";

type RecordIndex = StatusResponse["index"];

const PROBLEM_REASONS = {
  "inside-repo": "자료 폴더가 레포 안이다",
  "inside-records": "자료 폴더가 기록 폴더 안이다",
  denied: "자료 폴더에 쓸 권한이 없다",
};

const readingName = (
  projects: string[],
  nameOf: (key: string) => string | undefined,
) => {
  const [first, ...others] = projects;
  const name =
    first !== undefined && others.length === 0 ? nameOf(first) : undefined;

  return name ?? `프로젝트 ${formatCount(projects.length)}개`;
};

/** 읽는 프로젝트가 없으면 `null`이다. */
export const buildingWords = (
  { state, projects, readFiles, totalFiles }: RecordIndex,
  nameOf: (key: string) => string | undefined,
): string | null => {
  if (state !== "building" || projects.length === 0) return null;

  const words = `${readingName(projects, nameOf)}의 기록을 읽는 중`;

  return totalFiles === 0
    ? words
    : `${words} · 파일 ${formatCount(readFiles)}/${formatCount(totalFiles)}`;
};

/** 색인을 저장했으면 `null`이다. */
export const problemWords = ({ problem }: RecordIndex): string | null =>
  problem &&
  `색인을 저장하지 못해 켤 때마다 다시 읽는다 · ${PROBLEM_REASONS[problem]}`;
