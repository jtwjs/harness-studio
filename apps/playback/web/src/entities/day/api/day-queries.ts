import { queryOptions } from "@tanstack/react-query";

import {
  activitySchema,
  daySchema,
  projectsSchema,
  requestJson,
  sessionPlacesSchema,
} from "@/shared/api";

export const dayQueries = {
  all: () => ["days"] as const,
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
      queryKey: [...dayQueries.all(), "detail", project, day] as const,
      queryFn: () =>
        requestJson(
          `/api/projects/${encodeURIComponent(project)}/days/${day}`,
          daySchema,
        ),
    }),
  activity: (project: string, lastDay: string) =>
    queryOptions({
      queryKey: [...dayQueries.all(), "activity", project, lastDay] as const,
      queryFn: () =>
        requestJson(
          `/api/projects/${encodeURIComponent(project)}/activity/${lastDay}`,
          activitySchema,
        ),
    }),
};
