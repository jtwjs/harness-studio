import { queryOptions } from "@tanstack/react-query";

import {
  actionSourceSchema,
  activitySchema,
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
