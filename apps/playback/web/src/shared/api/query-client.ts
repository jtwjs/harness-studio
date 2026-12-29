import { QueryClient } from "@tanstack/react-query";

export const createQueryClient = (options?: { retry?: boolean }) =>
  new QueryClient({ defaultOptions: { queries: options } });
