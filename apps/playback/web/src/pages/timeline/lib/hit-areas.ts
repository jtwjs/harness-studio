const HIT_X = 24;

type Extent = { x: number; widthX: number };

/** 한 줄의 네모를 왼쪽부터 받아 누르는 자리를 낸다. 이웃과의 틈은 반씩 나눈다. */
export const widenHits = (blocks: Extent[]): Extent[] =>
  blocks.map(({ x, widthX }, index) => {
    const before = blocks[index - 1];
    const after = blocks[index + 1];
    const wantedX = Math.max(0, HIT_X - widthX) / 2;
    const leftGapX = before ? x - before.x - before.widthX : Infinity;
    const rightGapX = after ? after.x - x - widthX : Infinity;
    const leftX = Math.min(wantedX, Math.max(0, leftGapX) / 2);
    const rightX = Math.min(wantedX, Math.max(0, rightGapX) / 2);

    return { x: x - leftX, widthX: leftX + widthX + rightX };
  });
