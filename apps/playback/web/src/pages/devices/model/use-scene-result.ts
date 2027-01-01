import { type QueryKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

import { ruleQueries } from "@/entities/rule";
import type { Scene } from "@/shared/api";

export type ReceivedDetail = { queryKey: QueryKey; updatedAt: number };

interface SceneResultOptions {
  scene: Scene;
  /** 이 장면이 든 상세다. */
  detail: ReceivedDetail;
}

/**
 * 상세에서는 「진행 중」이던 장면의 결과가 원문의 답에 왔으면 그 결과를 준다.
 * 그 답이 상세보다 새것이면 상세를 다시 받는다. 받고 나면 상세가 더 새것이라 되풀이하지 않는다.
 */
export const useSceneResult = ({
  scene,
  detail,
}: SceneResultOptions): Pick<Scene, "next" | "nextPattern"> => {
  const queryClient = useQueryClient();
  const { data, dataUpdatedAt } = useQuery({
    ...ruleQueries.source(scene.call ?? ""),
    enabled: false,
  });
  const ended =
    scene.next === "running"
      ? data?.results.find(
          ({ ruleValue, next }) =>
            ruleValue === scene.ruleValue && next !== "running",
        )
      : undefined;
  const isDetailOlder = ended !== undefined && detail.updatedAt < dataUpdatedAt;

  const refetchDetail = useEffectEvent(() => {
    void queryClient.refetchQueries(
      { queryKey: detail.queryKey, exact: true },
      { cancelRefetch: false },
    );
  });

  useEffect(() => {
    if (isDetailOlder) refetchDetail();
  }, [isDetailOlder]);

  return ended ?? scene;
};
