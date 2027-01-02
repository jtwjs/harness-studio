import { focusManager, QueryClient } from "@tanstack/react-query";

// 서버가 같은 컴퓨터에 있어 네트워크가 끊겨도 답한다.
const NETWORK_MODE = "always";

const WINDOW_BACK_EVENTS = ["visibilitychange", "focus"];

// 기본값은 visibilitychange만 들어, 나란히 둔 창 사이를 오가는 때를 모른다.
focusManager.setEventListener((handleFocus) => {
  const notify = () => handleFocus();

  WINDOW_BACK_EVENTS.forEach((name) => window.addEventListener(name, notify));

  return () =>
    WINDOW_BACK_EVENTS.forEach((name) =>
      window.removeEventListener(name, notify),
    );
});

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        networkMode: NETWORK_MODE,
        // 기본값이면 useSuspenseQuery가 받은 지 1초 안에는 다시 받지 않는다.
        refetchOnWindowFocus: "always",
      },
      mutations: { networkMode: NETWORK_MODE },
    },
  });
