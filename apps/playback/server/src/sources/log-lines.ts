import { createReadStream } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export type LogLine = {
  text: string;
  /** 파일의 마지막 줄이고 줄바꿈이 없다. 기록하는 쪽이 아직 쓰는 중일 수 있다. */
  unterminated: boolean;
};

export type Fields = Record<string, unknown>;

export const textOf = (value: unknown) =>
  typeof value === "string" ? value : null;

const UNKNOWN_TRACK = "모름";

/** 하네스는 트랙을 모르면 칸을 비우지 않고 「모름」으로 적는다. */
export const trackOf = (value: unknown) =>
  value === UNKNOWN_TRACK ? null : textOf(value);

export const numberOf = (value: unknown) =>
  typeof value === "number" ? value : null;

export const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const fieldsOf = (value: unknown): Fields =>
  isFields(value) ? value : {};

/** 글이 `null`인 JSON과 갈리게 값을 싸서 낸다. */
export const parseJson = (text: string): { value: unknown } | null => {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return null;
  }
};

export const splitLines = (text: string): LogLine[] => {
  const texts = text.split("\n");

  return texts
    .map((line, index) => ({
      text: line,
      unterminated: index === texts.length - 1,
    }))
    .filter((line) => line.text.trim() !== "");
};

const NEWLINE = 0x0a;

/** 자리는 파일의 바이트로 센다. `end`는 줄바꿈의 다음이다. */
export type PlacedLine = LogLine & { start: number; end: number };

/** 큰 파일을 통째로 올리지 않고 조각마다 줄을 낸다. `from`은 줄이 시작하는 자리여야 한다. 읽지 못하면 던진다. */
export async function* readLines(
  path: string,
  from = 0,
): AsyncGenerator<PlacedLine> {
  const chunks: AsyncIterable<Buffer> = createReadStream(path, { start: from });
  let nextStart = from;
  /** 글자가 조각의 경계에 걸릴 수 있어, 줄이 끝날 때까지 바이트로 둔다. */
  let pending: Buffer[] = [];

  const takeLine = (unterminated: boolean): PlacedLine[] => {
    const bytes = Buffer.concat(pending);
    const text = bytes.toString("utf8");
    const start = nextStart;
    const end = start + bytes.length + (unterminated ? 0 : 1);
    pending = [];
    nextStart = end;

    return text.trim() === "" ? [] : [{ text, unterminated, start, end }];
  };

  for await (const chunk of chunks) {
    let start = 0;
    let end = chunk.indexOf(NEWLINE);
    while (end !== -1) {
      pending.push(chunk.subarray(start, end));
      yield* takeLine(false);
      start = end + 1;
      end = chunk.indexOf(NEWLINE, start);
    }
    pending.push(chunk.subarray(start));
  }

  yield* takeLine(true);
}

type LogExtension = ".jsonl" | ".tsv";

/** 폴더를 읽지 못하면 비어 있다. */
export const findLogFiles = async (
  dir: string | null,
  extension: LogExtension,
): Promise<string[]> => {
  if (dir === null) return [];
  const names = await readdir(dir).catch(() => []);

  return names
    .filter((name) => name.endsWith(extension))
    .sort()
    .map((name) => join(dir, name));
};

/** 폴더를 읽지 못하면 줄도 못 읽은 파일도 없다. `null`은 설정하지 않은 폴더다. */
export const readLogLines = async (
  dir: string | null,
  extension: LogExtension,
): Promise<{ lines: LogLine[]; unreadableFiles: number }> => {
  const files = await findLogFiles(dir, extension);
  const texts = await Promise.all(
    files.map((file) => readFile(file, "utf8").catch(() => null)),
  );

  return {
    lines: texts.flatMap((text) => (text === null ? [] : splitLines(text))),
    unreadableFiles: texts.filter((text) => text === null).length,
  };
};
