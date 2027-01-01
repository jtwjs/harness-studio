import { useLocation, useNavigate } from "@tanstack/react-router";

import type { MissingValue } from "./missing-value.ts";

// 부를 때마다 새 배열이면 주소가 바뀔 때마다 다시 그리고, 그때 `Navigate`가 또 이동해 끝나지 않는다.
const NONE_MISSING: MissingValue[] = [];

export const useMissingValues = () => {
  const navigate = useNavigate();
  const missing = useLocation({
    select: ({ state }) => state.missing ?? NONE_MISSING,
  });

  return {
    missing,
    dismissMissing: (value: MissingValue) =>
      void navigate({
        to: ".",
        search: true,
        replace: true,
        state: { missing: missing.filter((shown) => shown !== value) },
      }),
  };
};
