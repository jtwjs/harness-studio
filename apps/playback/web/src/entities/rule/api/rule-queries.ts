import { type QueryClient, queryOptions } from "@tanstack/react-query";

import {
  type PeriodDays,
  requestJson,
  type RowKind,
  ruleDetailSchema,
  ruleReasonsSchema,
  rulesSchema,
  sceneSourceSchema,
  statusSchema,
} from "@/shared/api";

export type RulePeriod = {
  days: PeriodDays;
  /** 기간의 마지막 날이다. */
  lastDay: string;
  /** `null`이면 모든 프로젝트다. */
  project: string | null;
};
type FirstPeriod = Omit<RulePeriod, "lastDay"> & {
  /** `null`이면 마지막 행동이 있는 날을 서버가 고른다. */
  lastDay: string | null;
};

const periodQuery = ({ days, lastDay, project }: FirstPeriod) =>
  new URLSearchParams({
    days: String(days),
    ...(lastDay === null ? {} : { lastDay }),
    ...(project === null ? {} : { project }),
  });

const detailPath = (kind: RowKind, id: string) =>
  kind === "hook-outside" || kind === "hook-unknown"
    ? `/api/rules/${kind}`
    : `/api/rules/${kind}/${encodeURIComponent(id)}`;

const requestList = (period: FirstPeriod) =>
  requestJson(`/api/rules?${periodQuery(period)}`, rulesSchema);

/** 본 답을 남겨 두면, 목록을 다시 받을 때 옛 답이 쓰인다. */
const takeFirstList = async (client: QueryClient, period: RulePeriod) => {
  const first = [null, period.lastDay]
    .map((lastDay) => ruleQueries.firstList({ ...period, lastDay }))
    .find(({ queryKey }) => {
      const state = client.getQueryState(queryKey);

      // 꺼진 관찰자가 남긴 빈 칸을 `query`로 읽으면 요청이 하나 더 나간다.
      return state?.status === "success" || state?.fetchStatus === "fetching";
    });
  if (first === undefined) return null;

  try {
    const answer = await client.query({ ...first, staleTime: "static" });

    return answer.lastDay === period.lastDay ? answer : null;
  } finally {
    client.removeQueries({ queryKey: first.queryKey, exact: true });
  }
};

export const ruleQueries = {
  all: () => ["rules"] as const,
  lists: () => [...ruleQueries.all(), "list"] as const,
  /** 프로젝트의 목록을 기다리는 동안 먼저 부르는 답이다. 쓰는 쪽은 `list`다. */
  firstList: (period: FirstPeriod) =>
    queryOptions({
      queryKey: [...ruleQueries.all(), "first-list", period] as const,
      queryFn: () => requestList(period),
      // 쓰지 않고 떠난 답이 다음에 열 때 쓰이면 옛 표가 보인다.
      gcTime: 0,
    }),
  list: (period: RulePeriod) =>
    queryOptions({
      queryKey: [...ruleQueries.lists(), period] as const,
      queryFn: async ({ client }) =>
        (await takeFirstList(client, period)) ?? requestList(period),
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
