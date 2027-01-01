import { useEffect, useEffectEvent, useRef } from "react";

import { rowIdOf } from "./row-mover";
import type { TableColumns } from "./table-columns";

interface UseKeptRowOptions {
  columns: TableColumns;
  /** 보이는 자리에 둘 줄을 찾는다. */
  keptRow: () => string | undefined;
}

/** 배치가 바뀌어 위 카드의 높이가 달라져도 보던 줄이 화면에 남는다. */
export const useKeptRow = ({ columns, keptRow }: UseKeptRowOptions) => {
  const shownColumns = useRef(columns);

  const keepRow = useEffectEvent(() => {
    const rowKey = keptRow();
    const row =
      rowKey === undefined ? null : document.getElementById(rowIdOf(rowKey));
    // jsdom에는 scrollIntoView가 없다.
    row?.scrollIntoView?.({ block: "nearest" });
  });

  useEffect(() => {
    if (shownColumns.current === columns) return;

    shownColumns.current = columns;
    keepRow();
  }, [columns]);
};
