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
  kind === "hook-outside" || kind === "hook-unknown"
    ? `/api/rules/${kind}`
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
      refetchOnWindowFocus: false,
    }),
  status: () =>
    queryOptions({
      queryKey: ["status"] as const,
      queryFn: () => requestJson("/api/status", statusSchema),
    }),
};
