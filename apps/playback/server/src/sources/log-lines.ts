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

export const numberOf = (value: unknown) =>
  typeof value === "number" ? value : null;

export const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const fieldsOf = (value: unknown): Fields =>
  isFields(value) ? value : {};

/** 깨진 글이면 `null`이다. 글이 `null`인 JSON과 갈리게 값을 싸서 낸다. */
export const parseJson = (text: string): { value: unknown } | null => {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return null;
  }
};

/** 빈 줄은 뺀다. */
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

/** 큰 파일을 통째로 올리지 않고 조각마다 줄을 낸다. 빈 줄은 뺀다. 읽지 못하면 던진다. */
export async function* readLines(path: string): AsyncGenerator<LogLine> {
  const chunks: AsyncIterable<Buffer> = createReadStream(path);
  /** 글자가 조각의 경계에 걸릴 수 있어, 줄이 끝날 때까지 바이트로 둔다. */
  let pending: Buffer[] = [];

  const takeLine = (unterminated: boolean): LogLine[] => {
    const text = Buffer.concat(pending).toString("utf8");
    pending = [];

    return text.trim() === "" ? [] : [{ text, unterminated }];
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

/** 폴더에서 그 확장자의 파일을 이름 차례로 읽는다. 폴더를 읽지 못하면 줄도 못 읽은 파일도 없다. `null`은 설정하지 않은 폴더다. */
export const readLogLines = async (
  dir: string | null,
  extension: ".jsonl" | ".tsv",
): Promise<{ lines: LogLine[]; unreadableFiles: number }> => {
  if (dir === null) return { lines: [], unreadableFiles: 0 };

  const names = await readdir(dir).catch(() => []);
  const files = names.filter((name) => name.endsWith(extension)).sort();
  const texts = await Promise.all(
    files.map((name) => readFile(join(dir, name), "utf8").catch(() => null)),
  );

  return {
    lines: texts.flatMap((text) => (text === null ? [] : splitLines(text))),
    unreadableFiles: texts.filter((text) => text === null).length,
  };
};
