import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import type { WorkStagesResponse } from "@/shared/api";

interface WorkStagesOptions {
  project: string;
  /** 모든 작업을 골랐으면 `null`이다. */
  workKey: string | null;
}

export type WorkStages =
  | { state: "no-work" }
  | { state: "waiting" }
  | { state: "failed" }
  | { state: "received"; stages: WorkStagesResponse };

/** 단계는 「할 일과 이유 보기」의 단추나 상세의 「왜」가 받고, 여기서는 받은 것을 읽기만 한다. */
export const useWorkStages = ({
  project,
  workKey,
}: WorkStagesOptions): WorkStages => {
  const { data, isError } = useQuery({
    ...dayQueries.workStages(project, workKey ?? ""),
    enabled: false,
  });
  if (workKey === null) return { state: "no-work" };
  if (data) return { state: "received", stages: data };

  return { state: isError ? "failed" : "waiting" };
};
