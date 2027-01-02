import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import { dayQueries } from "@/entities/day";
import { ruleQueries } from "@/entities/rule";
import type { ChangeAddedRequest } from "@/shared/api";

import { changeAdded } from "../api/change-added";

/** 목록을 다시 받을 때까지 `isSaving`이다. 그동안 부른 `change`는 보내지 않는다. */
export const useChangeAdded = () => {
  // `isPending`은 다시 그린 뒤에야 바뀌어, 그 전에 또 누른 것을 막지 못한다.
  const isSendingRef = useRef(false);
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: changeAdded,
    onSuccess: () => {
      [
        dayQueries.all(),
        dayQueries.places().queryKey,
        ruleQueries.all(),
        ruleQueries.status().queryKey,
      ].forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));

      return queryClient.invalidateQueries({
        queryKey: dayQueries.projects().queryKey,
      });
    },
    onSettled: () => {
      isSendingRef.current = false;
    },
  });

  const change = (added: ChangeAddedRequest) => {
    if (isSendingRef.current) return;

    isSendingRef.current = true;
    mutate(added);
  };

  return { isSaving: isPending, error, change };
};
