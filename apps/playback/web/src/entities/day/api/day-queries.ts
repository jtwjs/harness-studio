import { queryOptions } from "@tanstack/react-query";

import {
  actionSourceSchema,
  activitySchema,
  dashboardSchema,
  daySchema,
  foundProjectsSchema,
  type PeriodDays,
  periodSchema,
  projectsSchema,
  requestJson,
  sessionPlacesSchema,
  workStagesSchema,
} from "@/shared/api";

export const dayQueries = {
  all: () => ["days"] as const,
  project: (project: string) => [...dayQueries.all(), project] as const,
  /** 둘째 칸이 글자면 이름이 같은 프로젝트의 열쇠와 겹친다. */
  dashboards: () => [...dayQueries.all(), { of: "dashboard" }] as const,
  /** `day`는 기간의 마지막 날이다. 없으면 서버가 오늘로 정한다. */
  dashboard: (days: PeriodDays, day: string | undefined) =>
    queryOptions({
      queryKey: [...dayQueries.dashboards(), days, day] as const,
      queryFn: () =>
        requestJson(
          `/api/dashboard?${new URLSearchParams({
            days: String(days),
            ...(day !== undefined && { lastDay: day }),
          }).toString()}`,
          dashboardSchema,
        ),
    }),
  projects: () =>
    queryOptions({
      queryKey: ["projects"] as const,
      queryFn: () => requestJson("/api/projects", projectsSchema),
    }),
  found: () =>
    queryOptions({
      queryKey: [...dayQueries.projects().queryKey, "found"] as const,
      queryFn: () => requestJson("/api/projects/found", foundProjectsSchema),
    }),
  places: () =>
    queryOptions({
      queryKey: ["session-places"] as const,
      queryFn: () => requestJson("/api/session-places", sessionPlacesSchema),
    }),
  day: (project: string, day: string) =>
    queryOptions({
      queryKey: [...dayQueries.project(project), "detail", day] as const,
      queryFn: () =>
        requestJson(
          `/api/projects/${encodeURIComponent(project)}/days/${day}`,
          daySchema,
        ),
    }),
  activity: (project: string, lastDay: string) =>
    queryOptions({
      queryKey: [...dayQueries.project(project), "activity", lastDay] as const,
      queryFn: () =>
        requestJson(
          `/api/projects/${encodeURIComponent(project)}/activity/${lastDay}`,
          activitySchema,
        ),
    }),
  period: (project: string, days: PeriodDays, lastDay: string) =>
    queryOptions({
      queryKey: [
        ...dayQueries.project(project),
        "period",
        days,
        lastDay,
      ] as const,
      queryFn: () =>
        requestJson(
          `/api/projects/${encodeURIComponent(project)}/periods/${days}/${lastDay}`,
          periodSchema,
        ),
    }),
  workStages: (project: string, work: string) =>
    queryOptions({
      queryKey: [...dayQueries.project(project), "stages", work] as const,
      queryFn: () =>
        requestJson(
          `/api/projects/${encodeURIComponent(project)}/works/${encodeURIComponent(work)}/stages`,
          workStagesSchema,
        ),
    }),
  actionSource: (call: string) =>
    queryOptions({
      queryKey: ["action-source", call] as const,
      queryFn: () =>
        requestJson(
          `/api/actions/${encodeURIComponent(call)}/source`,
          actionSourceSchema,
        ),
      refetchOnWindowFocus: false,
    }),
};
