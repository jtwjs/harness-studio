import { useQueryClient } from "@tanstack/react-query";

import { ruleQueries } from "../api/rule-queries";

export const useRefreshStatus = () => {
  const queryClient = useQueryClient();

  return () =>
    void queryClient.invalidateQueries({
      queryKey: ruleQueries.status().queryKey,
    });
};
