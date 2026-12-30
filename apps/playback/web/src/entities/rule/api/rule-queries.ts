import { queryOptions } from "@tanstack/react-query";

import {
  requestJson,
  type RowKind,
  ruleDetailSchema,
  rulesSchema,
  sceneSourceSchema,
  statusSchema,
} from "@/shared/api";

const detailPath = (kind: RowKind, id: string) =>
  kind === "hook-unknown"
    ? "/api/rules/hook-unknown"
    : `/api/rules/${kind}/${encodeURIComponent(id)}`;

export const ruleQueries = {
  all: () => ["rules"] as const,
  lists: () => [...ruleQueries.all(), "list"] as const,
  list: () =>
    queryOptions({
      queryKey: ruleQueries.lists(),
      queryFn: () => requestJson("/api/rules", rulesSchema),
    }),
  detail: (kind: RowKind, id: string) =>
    queryOptions({
      queryKey: [...ruleQueries.all(), "detail", kind, id] as const,
      queryFn: () => requestJson(detailPath(kind, id), ruleDetailSchema),
    }),
  source: (call: string) =>
    queryOptions({
      queryKey: [...ruleQueries.all(), "source", call] as const,
      queryFn: () =>
        requestJson(
          `/api/scenes/${encodeURIComponent(call)}/source`,
          sceneSourceSchema,
        ),
      // useSuspenseQuery는 gcTime을 1,000ms 아래로 못 내려 접은 뒤에도 글이 남는다. 이 요청만 useQuery로 읽는다.
      gcTime: 0,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    }),
  status: () =>
    queryOptions({
      queryKey: ["status"] as const,
      queryFn: () => requestJson("/api/status", statusSchema),
    }),
};
