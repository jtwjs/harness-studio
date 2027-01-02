import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { ChangeAddedRequest } from "@/shared/api";

import { changeAdded } from "../api/change-added";

const markAdded = async (queryClient: QueryClient, added: string[]) => {
  const { queryKey } = dayQueries.found();
  // 저장하기 전에 부른 답이 늦게 와서 고친 것을 덮지 않게 한다.
  await queryClient.cancelQueries({ queryKey });
  queryClient.setQueryData(
    queryKey,
    (found) =>
      found && {
        ...found,
        projects: found.projects.map((project) => ({
          ...project,
          isAdded: added.includes(project.key),
        })),
      },
  );
};

/** 저장의 답이 올 때까지 `isSaving`이다. 그동안 부른 `change`는 보내지 않는다. 답이 오면 찾은 목록을 먼저 고치고, 두 목록은 뒤에서 다시 받는다. `onSaved`는 부른 부품이 없어졌으면 부르지 않는다. */
export const useChangeAdded = () => {
  // `isPending`은 다시 그린 뒤에야 바뀌어, 그 전에 또 누른 것을 막지 못한다.
  const isSendingRef = useRef(false);
  const queryClient = useQueryClient();
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: changeAdded,
    onSuccess: async ({ added }) => {
      await markAdded(queryClient, added);
      [
        dayQueries.projects().queryKey,
        dayQueries.all(),
        dayQueries.places().queryKey,
        ruleQueries.all(),
        ruleQueries.status().queryKey,
      ].forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
    },
    onSettled: () => {
      isSendingRef.current = false;
    },
  });

  const change = (
    added: ChangeAddedRequest,
    { onSaved }: { onSaved?: () => void } = {},
  ) => {
    if (isSendingRef.current) return;

    isSendingRef.current = true;
    mutate(added, { onSuccess: onSaved });
  };

  return { isSaving: isPending, isSaved: isSuccess, error, change };
};
