import { useState } from "react";

import type { ProjectsResponse } from "@/shared/api";

interface OpenedDayOptions {
  /** `key`가 `null`이면 모든 프로젝트다. */
  project: {
    key: string | null;
    lastDay: ProjectsResponse["projects"][number]["lastDay"];
  };
  /** 주소에 적힌 날이다. */
  addressDay: string | undefined;
  /** 프로젝트의 목록을 받은 날이다. */
  listedDay: string;
}

/** 주소에 날이 없으면 그 프로젝트를 처음 연 때의 마지막 날이다. 목록을 다시 받아도 바뀌지 않는다. */
export const useOpenedDay = ({
  project: { key, lastDay },
  addressDay,
  listedDay,
}: OpenedDayOptions): string => {
  const [first, setFirst] = useState({ key, lastDay });

  const isKept =
    first.key === key && (first.lastDay !== null || lastDay === null);
  if (!isKept) setFirst({ key, lastDay });

  return addressDay ?? (isKept ? first.lastDay : lastDay) ?? listedDay;
};
