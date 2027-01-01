import { queryOptions } from "@tanstack/react-query";

import {
  type PeriodDays,
  requestJson,
  type RowKind,
  ruleDetailSchema,
  rulesSchema,
  sceneSourceSchema,
  statusSchema,
} from "@/shared/api";

type RulePeriod = {
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  lastDay: string;
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
};

const periodQuery = ({ days, lastDay, project }: RulePeriod) =>
  new URLSearchParams({
    days: String(days),
    lastDay,
    ...(project === null ? {} : { project }),
  });

const detailPath = (kind: RowKind, id: string) =>
  kind === "hook-outside" || kind === "hook-unknown"
    ? `/api/rules/${kind}`
    : `/api/rules/${kind}/${encodeURIComponent(id)}`;

export const ruleQueries = {
  all: () => ["rules"] as const,
  lists: () => [...ruleQueries.all(), "list"] as const,
  list: (period: RulePeriod) =>
    queryOptions({
      queryKey: [...ruleQueries.lists(), period] as const,
      queryFn: () =>
        requestJson(`/api/rules?${periodQuery(period)}`, rulesSchema),
    }),
  detail: (kind: RowKind, id: string, period: RulePeriod) =>
    queryOptions({
      queryKey: [...ruleQueries.all(), "detail", kind, id, period] as const,
      queryFn: () =>
        requestJson(
          `${detailPath(kind, id)}?${periodQuery(period)}`,
          ruleDetailSchema,
        ),
    }),
  source: (call: string) =>
    queryOptions({
      queryKey: ["scene-source", call] as const,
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
