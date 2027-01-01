import type { SortColumn } from "@/entities/rule";

export type CountColumn<Key extends SortColumn = SortColumn> = {
  key: Key;
  word: string;
  /** 칸의 폭(px)이다. */
  width: number;
};

/** 표의 칸과 그 폭(px)이다. */
export interface TableColumns<Key extends SortColumn = SortColumn> {
  /** 카드를 세로로 쌓는다. */
  isNarrow: boolean;
  nameX: number;
  /** 첫 수의 칸 머리다. 훅과 규칙이 세는 것이 다르다. */
  driftedWord: string;
  driftedX: number;
  /** 그래프 바로 뒤의 글 칸이다. 그 칸이 없으면 `null`이다. */
  textColumn: { word: string; width: number } | null;
  counts: CountColumn<Key>[];
  /** 그래프 앞의 폭이다. 위 카드의 그래프도 이 폭으로 표의 그래프와 시작을 맞춘다. */
  leadX: number;
  /** 그래프 뒤의 폭이다. 위 카드의 그래프도 이 폭으로 표의 그래프와 끝을 맞춘다. */
  tailX: number;
}

export const withSums = <Key extends SortColumn>(
  columns: Omit<TableColumns<Key>, "leadX" | "tailX">,
): TableColumns<Key> => ({
  ...columns,
  leadX: columns.nameX + columns.driftedX,
  tailX: columns.counts.reduce(
    (sum, { width }) => sum + width,
    columns.textColumn?.width ?? 0,
  ),
});
