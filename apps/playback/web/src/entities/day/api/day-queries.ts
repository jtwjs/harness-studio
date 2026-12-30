import { queryOptions } from "@tanstack/react-query";

import { daySchema, projectsSchema, requestJson } from "@/shared/api";

export const dayQueries = {
  all: () => ["days"] as const,
  projects: () =>
    queryOptions({
      queryKey: ["projects"] as const,
      queryFn: () => requestJson("/api/projects", projectsSchema),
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
};
