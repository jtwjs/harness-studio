import { useState } from "react";

import type { ProjectsResponse } from "@/shared/api";

interface OpenedDayOptions {
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
  /** 프로젝트의 목록을 아직 받지 못했으면 `null`이다. */
  listed: {
    lastDay: ProjectsResponse["projects"][number]["lastDay"];
    /** 목록을 받은 날이다. */
    listedDay: string;
  } | null;
  /** 주소에 적힌 날이다. */
  addressDay: string | undefined;
}

/**
 * 주소에 날이 없으면 그 프로젝트를 처음 연 때의 마지막 날이다. 목록을 다시 받아도 바뀌지 않는다.
 * 목록을 받기 전에는 주소의 날만 안다.
 */
export const useOpenedDay = ({
  project,
  listed,
  addressDay,
}: OpenedDayOptions): string | undefined => {
  const lastDay = listed?.lastDay ?? null;
  const [first, setFirst] = useState({ project, lastDay });

  const isKept =
    first.project === project && (first.lastDay !== null || lastDay === null);
  if (!isKept) setFirst({ project, lastDay });

  return addressDay ?? (isKept ? first.lastDay : lastDay) ?? listed?.listedDay;
};
