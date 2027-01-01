export type RowStep = -1 | 1;

const ROW_KEYS: Record<string, RowStep | undefined> = {
  ArrowUp: -1,
  ArrowDown: 1,
};

/** 줄을 옮기는 키가 아니면 `undefined`다. */
export const rowStepOf = (key: string): RowStep | undefined => ROW_KEYS[key];

export const rowIdOf = (rowKey: string): string => `device-row ${rowKey}`;

export const focusedRow = (rowKeys: string[]): string | undefined =>
  rowKeys.find((rowKey) => rowIdOf(rowKey) === document.activeElement?.id);

interface RowMoverOptions {
  /** 지금 보이는 줄이고 화면의 차례다. */
  rowKeys: string[];
  selectedRow: string | undefined;
  onRowPick: (rowKey: string) => void;
}

/** 상세가 열려 있으면 옮긴 줄의 상세를 연다. 떠날 줄이 없으면 다음 줄은 첫 줄이다. */
export const rowMover =
  ({ rowKeys, selectedRow, onRowPick }: RowMoverOptions) =>
  (from: string | undefined, step: RowStep) => {
    const next = rowKeys[rowKeys.findIndex((rowKey) => rowKey === from) + step];
    if (next === undefined) return;

    document.getElementById(rowIdOf(next))?.focus();
    if (selectedRow !== undefined) onRowPick(next);
  };
