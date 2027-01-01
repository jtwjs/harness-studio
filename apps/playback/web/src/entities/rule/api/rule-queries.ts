import { queryOptions } from "@tanstack/react-query";

import {
  type PeriodDays,
  requestJson,
  type RowKind,
  ruleDetailSchema,
  ruleReasonsSchema,
  rulesSchema,
  type RulesResponse,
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
export type ListPeriod = Omit<RulePeriod, "lastDay"> & {
  /** `null`이면 마지막 행동이 있는 날을 서버가 고른다. 다시 받을 때는 처음 고른 날 그대로다. */
  lastDay: string | null;
};

const periodQuery = ({ days, lastDay, project }: ListPeriod) =>
  new URLSearchParams({
    days: String(days),
    ...(lastDay === null ? {} : { lastDay }),
    ...(project === null ? {} : { project }),
  });

const detailPath = (kind: RowKind, id: string) =>
  kind === "hook-outside" || kind === "hook-unknown"
    ? `/api/rules/${kind}`
    : `/api/rules/${kind}/${encodeURIComponent(id)}`;

export const ruleQueries = {
  all: () => ["rules"] as const,
  lists: () => [...ruleQueries.all(), "list"] as const,
  list: (period: ListPeriod) =>
    queryOptions({
      queryKey: [...ruleQueries.lists(), period] as const,
      queryFn: ({ client, queryKey }) => {
        // 서버가 날을 다시 고르면 보던 기간이 바뀐다.
        const lastDay =
          period.lastDay ??
          client.getQueryData<RulesResponse>(queryKey)?.lastDay ??
          null;

        return requestJson(
          `/api/rules?${periodQuery({ ...period, lastDay })}`,
          rulesSchema,
        );
      },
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
  /** 모든 프로젝트의 까닭이 온다. */
  reasons: (
    rule: string,
    { days, lastDay }: Pick<RulePeriod, "days" | "lastDay">,
  ) =>
    queryOptions({
      queryKey: [
        ...ruleQueries.all(),
        "reasons",
        rule,
        { days, lastDay },
      ] as const,
      queryFn: () =>
        requestJson(
          `${detailPath("rule", rule)}/reasons?${periodQuery({ days, lastDay, project: null })}`,
          ruleReasonsSchema,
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
