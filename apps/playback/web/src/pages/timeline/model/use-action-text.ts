import { useQuery } from "@tanstack/react-query";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { ActionWords, DayAction, SceneSourceResponse } from "@/shared/api";

export type Answer<Data> =
  | { state: "waiting" }
  | { state: "failed" }
  | { state: "received"; data: Data };

const answerOf = <Data>({
  data,
  isError,
}: {
  data: Data | undefined;
  isError: boolean;
}): Answer<Data> => {
  if (data !== undefined) return { state: "received", data };

  return { state: isError ? "failed" : "waiting" };
};

/** 막힌 행동의 원문을 부른 쪽은 따로 있고, 여기서는 그 답을 읽기만 한다. */
export const useSceneSource = (call: string): Answer<SceneSourceResponse> =>
  answerOf(useQuery({ ...ruleQueries.source(call), enabled: false }));

/** 원문은 상세의 원문 칸이 부르고, 여기서는 그 답의 설명과 말을 읽기만 한다. */
export const useActionText = ({
  call,
  blocks,
}: DayAction): Answer<ActionWords> => {
  const scene = useSceneSource(call);
  const source = useQuery({
    ...dayQueries.actionSource(call),
    enabled: false,
  });

  return blocks.length > 0 ? scene : answerOf(source);
};
