type BlockMark = {
  id: string;
  kind: string;
  x: number;
  /** 또 막힌 표시면 앞서 막힌 표시의 `id`다. */
  againOf: string | null;
};

export type MarkGroup = {
  ids: string[];
  x: number;
  /** 0이 제자리이고, 겹칠 때마다 하나씩 옮긴다. */
  level: number;
  /** 묶음 안에 또 막힌 표시가 있어 표시 둘로 띄워 그린다. */
  paired: boolean;
};
/** `from` · `to`는 `groups`의 차례다. */
export type MarkLink = { from: number; to: number };

interface MarkSizes {
  sizeX: number;
  pairGapX: number;
}

type Gathered<Mark> = { x: number; marks: Mark[] };

/** 표시는 `x`가 작은 것부터 받는다. */
export const gatherMarks = <Mark extends { kind: string; x: number }>(
  marks: Mark[],
  sizeX: number,
): Gathered<Mark>[] => {
  const groups: Gathered<Mark>[] = [];
  const lastOfKind = new Map<string, Gathered<Mark>>();

  for (const mark of marks) {
    const last = lastOfKind.get(mark.kind);
    if (last && mark.x - last.x < sizeX) {
      last.marks.push(mark);
      continue;
    }

    const group = { x: mark.x, marks: [mark] };
    groups.push(group);
    lastOfKind.set(mark.kind, group);
  }

  return groups;
};

/** 겹치지 않으면 0이고, 겹칠 때마다 하나씩 커진다. `x`가 작은 것부터 받는다. */
export const placeLevels = (
  blocks: { x: number; widthX: number }[],
): number[] => {
  const levelEnds: number[] = [];

  return blocks.map(({ x, widthX }) => {
    const free = levelEnds.findIndex((endX) => endX <= x);
    const level = free === -1 ? levelEnds.length : free;
    levelEnds[level] = x + widthX;

    return level;
  });
};

/** 표시는 `x`가 작은 것부터 받는다. */
export const placeMarks = (
  marks: BlockMark[],
  { sizeX, pairGapX }: MarkSizes,
): { groups: MarkGroup[]; links: MarkLink[] } => {
  const gathered = gatherMarks(marks, sizeX);
  const groupOf = new Map(
    gathered.flatMap((group, index) =>
      group.marks.map(({ id }) => [id, index] as const),
    ),
  );
  const earlierGroups = gathered.map(
    (group) =>
      new Set(
        group.marks.flatMap(({ againOf }) => {
          const earlier = againOf === null ? undefined : groupOf.get(againOf);

          return earlier === undefined ? [] : [earlier];
        }),
      ),
  );
  const isPaired = (index: number) => earlierGroups[index]?.has(index) ?? false;
  const levels = placeLevels(
    gathered.map(({ x }, index) => ({
      x,
      widthX: isPaired(index) ? sizeX + pairGapX : sizeX,
    })),
  );

  return {
    groups: gathered.map((group, index) => ({
      ids: group.marks.map(({ id }) => id),
      x: group.x,
      level: levels[index] ?? 0,
      paired: isPaired(index),
    })),
    links: earlierGroups.flatMap((earlier, to) =>
      [...earlier].filter((from) => from !== to).map((from) => ({ from, to })),
    ),
  };
};
