import { useEffect, useEffectEvent, useRef } from "react";

import type { HookColumns } from "./hook-columns";
import { hookRowId } from "./hook-row-mover";

interface UseKeptRowOptions {
  columns: HookColumns;
  /** 보이는 자리에 둘 훅을 찾는다. */
  keptHook: () => string | undefined;
}

/** 배치가 바뀌어 위 카드의 높이가 달라져도 보던 줄이 화면에 남는다. */
export const useKeptRow = ({ columns, keptHook }: UseKeptRowOptions) => {
  const shownColumns = useRef(columns);

  const keepRow = useEffectEvent(() => {
    const hook = keptHook();
    const row =
      hook === undefined ? null : document.getElementById(hookRowId(hook));
    // jsdom에는 scrollIntoView가 없다.
    row?.scrollIntoView?.({ block: "nearest" });
  });

  useEffect(() => {
    if (shownColumns.current === columns) return;

    shownColumns.current = columns;
    keepRow();
  }, [columns]);
};
