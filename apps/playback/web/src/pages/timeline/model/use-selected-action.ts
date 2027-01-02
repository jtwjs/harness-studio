import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import type { DayAction, DayResponse } from "@/shared/api";

interface SelectedActionOptions {
  /** 주소에 프로젝트가 없으면 `null`이다. */
  project: string | null;
  /** 아직 모르면 `undefined`다. */
  day: string | undefined;
  /** 주소에 고른 행동이 없으면 `undefined`다. */
  call: string | undefined;
}

/** 하루를 받지 못했거나 그날에 없는 행동이면 `null`이다. 하루는 본문이 받고, 여기서는 받은 것을 읽기만 한다. */
export const useSelectedAction = ({
  project,
  day,
  call,
}: SelectedActionOptions): { day: DayResponse; action: DayAction } | null => {
  const { data } = useQuery({
    ...dayQueries.day(project ?? "", day ?? ""),
    enabled: false,
  });
  const action = data?.actions.find((own) => own.call === call);

  return data && action ? { day: data, action } : null;
};
