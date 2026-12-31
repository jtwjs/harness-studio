import type { StatusResponse } from "@/shared/api";

type RecordIndex = StatusResponse["index"];

const PROBLEM_REASONS = {
  "inside-repo": "자료 폴더가 레포 안이다",
  "inside-records": "자료 폴더가 기록 폴더 안이다",
  denied: "자료 폴더에 쓸 권한이 없다",
};

const withCommas = (count: number) => count.toLocaleString("ko-KR");

/** 색인을 만드는 중이 아니면 `null`이다. */
export const buildingWords = ({
  state,
  readFiles,
  totalFiles,
}: RecordIndex): string | null => {
  if (state !== "building") return null;

  return totalFiles === 0
    ? "색인 중"
    : `색인 중 · ${withCommas(readFiles)}/${withCommas(totalFiles)} 파일`;
};

/** 색인을 저장했으면 `null`이다. */
export const problemWords = ({ problem }: RecordIndex): string | null =>
  problem &&
  `색인을 저장하지 못해 켤 때마다 다시 읽는다 · ${PROBLEM_REASONS[problem]}`;
