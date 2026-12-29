import { stat } from "node:fs/promises";

export type FileMemory<Value> = {
  /** 읽지 못한 파일의 값은 `null`이다. 넘기지 않은 파일의 값은 버린다. */
  readAll: (files: string[]) => Promise<Map<string, Value | null>>;
  isReading: () => boolean;
};

type Kept<Value> = { size: number; mtimeMs: number; value: Value };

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

export const createFileMemory = <Value>(
  read: (file: string) => Promise<Value | null>,
): FileMemory<Value> => {
  const kept = new Map<string, Kept<Value>>();
  const running = new Map<string, Promise<Value | null>>();
  let calls = 0;

  const refresh = async (file: string): Promise<Value | null> => {
    const stats = await stat(file).catch(() => null);
    const last = kept.get(file);
    if (
      stats !== null &&
      last?.size === stats.size &&
      last.mtimeMs === stats.mtimeMs
    ) {
      return last.value;
    }

    kept.delete(file);
    const value = stats === null ? null : await read(file);
    if (stats !== null && value !== null) {
      kept.set(file, { size: stats.size, mtimeMs: stats.mtimeMs, value });
    }

    return value;
  };

  const readOne = (file: string): Promise<Value | null> => {
    const joined = running.get(file);
    if (joined) return joined;

    const reading = refresh(file).finally(() => running.delete(file));
    running.set(file, reading);

    return reading;
  };

  return {
    readAll: async (files) => {
      calls += 1;
      try {
        const wanted = new Set(files);
        for (const file of kept.keys()) {
          if (!wanted.has(file)) kept.delete(file);
        }

        return new Map(
          await mapInBatches(
            [...wanted],
            async (file) => [file, await readOne(file)] as const,
          ),
        );
      } finally {
        calls -= 1;
      }
    },
    isReading: () => calls > 0,
  };
};
