import { fieldsOf } from "../sources/log-lines.ts";

/** 본 클론의 경로에서 색 번호로 간다. `null`은 회색이다. */
export type ProjectColors = ReadonlyMap<string, number | null>;

const COLORS = [0, 1, 2, 3, 4, 5];

const isColor = (value: unknown): value is number =>
  COLORS.some((color) => color === value);

/**
 * 파일에서 읽은 값을 거른다. 틀린 번호와 겹친 번호는 없는 것이 된다. 겹치면 `added`의 차례로 앞의 것이 갖는다.
 * 추가하지 않은 것의 회색도 없는 것이 된다.
 */
export const readColors = (value: unknown, added: string[]): ProjectColors => {
  const stored = new Map(Object.entries(fieldsOf(value)));
  const clones = [...new Set([...added, ...stored.keys()])];
  const numbered = clones.flatMap((clone) => {
    const color = stored.get(clone);

    return isColor(color) ? [{ clone, color }] : [];
  });
  const ownerOf = (color: number) =>
    numbered.find((other) => other.color === color)?.clone;

  return new Map<string, number | null>([
    ...numbered
      .filter(({ clone, color }) => ownerOf(color) === clone)
      .map(({ clone, color }) => [clone, color] as const),
    ...added
      .filter((clone) => stored.get(clone) === null)
      .map((clone) => [clone, null] as const),
  ]);
};

const giveColor = (
  colors: ProjectColors,
  clone: string,
  added: ReadonlySet<string>,
): ProjectColors => {
  const numbered = [...colors].filter(([, color]) => color !== null);
  const given = new Set(numbered.map(([, color]) => color));
  const inUse = new Set(
    numbered.flatMap(([owner, color]) => (added.has(owner) ? [color] : [])),
  );
  const color =
    COLORS.find((candidate) => !given.has(candidate)) ??
    COLORS.find((candidate) => !inUse.has(candidate)) ??
    null;

  return new Map([
    ...[...colors].filter(([, other]) => other === null || other !== color),
    [clone, color],
  ]);
};

/** `added`에 번호가 없는 것이 있으면 그 차례로 채운다. */
export const fillColors = (
  known: ProjectColors,
  added: string[],
): ProjectColors => {
  const clones = new Set(added);

  return [...clones]
    .filter((clone) => !known.has(clone))
    .reduce((colors, clone) => giveColor(colors, clone, clones), known);
};

export const changeColors = (
  known: ProjectColors,
  before: string[],
  after: string[],
): ProjectColors => {
  const kept = [...fillColors(known, before)].filter(
    ([clone, color]) => color !== null || after.includes(clone),
  );

  return fillColors(new Map(kept), after);
};
