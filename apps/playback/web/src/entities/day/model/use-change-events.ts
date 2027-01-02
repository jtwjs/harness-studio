import {
  type QueryClient,
  type QueryKey,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";

import { changeEventSchema, parseJson } from "@/shared/api";

import { dayQueries } from "../api/day-queries.ts";

const REOPEN_MS = 1000;

const untilIdle = (queryClient: QueryClient, queryKey: QueryKey) =>
  new Promise<void>((resolve) => {
    const isIdle = () => queryClient.isFetching({ queryKey }) === 0;
    if (isIdle()) {
      resolve();
      return;
    }

    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      if (!isIdle()) return;

      unsubscribe();
      resolve();
    });
  });

interface ChangeEventsOptions {
  /** `null`이면 어느 프로젝트가 바뀌어도 다시 받는다. */
  project: string | null;
  /** 다시 받을 것의 열쇠다. */
  queryKey: QueryKey;
  /** 놓친 알림이 있었을 수 있을 때도 부른다. */
  onListChanged: () => void;
}

/** 기록이 바뀌면 `queryKey`의 것을, 추가한 목록이 바뀌면 프로젝트 목록을 다시 받는다. 탭이 가려진 동안에는 듣지 않는다. `isRefreshing`은 그렇게 받는 중이다. */
export const useChangeEvents = ({
  project,
  queryKey,
  onListChanged,
}: ChangeEventsOptions) => {
  const [refreshes, setRefreshes] = useState(0);
  const queryClient = useQueryClient();

  const openedKey = useEffectEvent(() => queryKey);
  const notifyListChanged = useEffectEvent(onListChanged);

  useEffect(() => {
    const refreshedKey = openedKey();
    /** 듣지 않는 동안에는 없다. */
    let source: EventSource | undefined;
    let reopenTimer: ReturnType<typeof setTimeout> | undefined;
    let isWaiting = false;
    let hasMissed = false;

    // 서버는 버린 요청도 끝까지 계산한다. 도는 것을 두고, 끝난 뒤에 한 번만 더 부른다.
    const refresh = async () => {
      if (isWaiting) return;

      isWaiting = true;
      await untilIdle(queryClient, refreshedKey);
      isWaiting = false;
      setRefreshes((count) => count + 1);
      await queryClient.invalidateQueries({ queryKey: refreshedKey });
      setRefreshes((count) => count - 1);
    };

    const refreshList = () => {
      void queryClient.invalidateQueries({
        queryKey: dayQueries.projects().queryKey,
      });
      notifyListChanged();
    };

    const onOpen = () => {
      if (hasMissed) {
        void refresh();
        refreshList();
      }
      hasMissed = false;
    };
    const onChange = ({ data }: MessageEvent<string>) => {
      const change = changeEventSchema.safeParse(parseJson(data));
      if (!change.success) return;
      if (change.data.listChanged) refreshList();
      if (project === null || change.data.projects.includes(project)) {
        void refresh();
      }
    };
    const onError = () => {
      hasMissed = true;
      // 서버가 오류로 답하면 브라우저는 다시 잇지 않는다.
      if (source && source.readyState === source.CLOSED) {
        reopenTimer = setTimeout(open, REOPEN_MS);
      }
    };
    const open = () => {
      source = new EventSource("/api/events");
      source.addEventListener("open", onOpen);
      source.addEventListener("change", onChange);
      source.addEventListener("error", onError);
    };
    const close = () => {
      clearTimeout(reopenTimer);
      source?.close();
      source = undefined;
    };
    const matchVisibility = () => {
      if (document.visibilityState === "hidden") {
        close();
        hasMissed = true;
      } else if (!source) {
        open();
      }
    };
    matchVisibility();
    document.addEventListener("visibilitychange", matchVisibility);

    return () => {
      document.removeEventListener("visibilitychange", matchVisibility);
      close();
    };
  }, [project, queryClient]);

  return { isRefreshing: refreshes > 0 };
};
