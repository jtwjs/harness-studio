type LaneBlock = { id: string; owner: string; startMs: number; endMs: number };

/** 네모는 시작한 때의 차례로 받는다. */
export const assignRows = (
  blocks: LaneBlock[],
): { rows: Map<string, number>; rowCount: number } => {
  const rows = new Map<string, number>();
  const rowEnds: number[] = [];
  const ownerRows = new Map<string, number>();

  for (const { id, owner, startMs, endMs } of blocks) {
    const isFree = (row: number) => (rowEnds[row] ?? -Infinity) <= startMs;
    const ownRow = ownerRows.get(owner);
    const firstFree = rowEnds.findIndex((rowEndMs) => rowEndMs <= startMs);
    const row =
      ownRow !== undefined && isFree(ownRow)
        ? ownRow
        : firstFree === -1
          ? rowEnds.length
          : firstFree;

    rows.set(id, row);
    rowEnds[row] = endMs;
    ownerRows.set(owner, row);
  }

  return { rows, rowCount: rowEnds.length };
};
