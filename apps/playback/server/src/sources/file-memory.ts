/** 세션 파일은 클 수 있어 한꺼번에 다 열지 않는다. */
const FILES_AT_ONCE = 16;

export const mapInBatches = async <Item, Result>(
  items: Item[],
  run: (item: Item) => Promise<Result>,
): Promise<Result[]> => {
  if (items.length === 0) return [];

  const done = await Promise.all(items.slice(0, FILES_AT_ONCE).map(run));

  return [...done, ...(await mapInBatches(items.slice(FILES_AT_ONCE), run))];
};

export const firstFound = async <Value>(
  files: string[],
  read: (file: string) => Promise<Value | null>,
): Promise<Value | null> => {
  const [file, ...rest] = files;
  if (file === undefined) return null;

  return (await read(file)) ?? firstFound(rest, read);
};
