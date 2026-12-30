import { queryOptions } from "@tanstack/react-query";

import {
  actionSourceSchema,
  activitySchema,
  daySchema,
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
      // useSuspenseQuery는 gcTime을 1,000ms 아래로 못 내려 상세를 닫은 뒤에도 원문이 남는다. 이 요청은 useQuery로 읽는다.
      gcTime: 0,
      refetchOnWindowFocus: false,
    }),
};
