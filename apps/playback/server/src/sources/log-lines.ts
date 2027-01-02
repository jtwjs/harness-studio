import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { type FileHandle, open, readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { isMissing } from "../config.ts";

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

/** 폴더가 없으면 비어 있고, 있는데 읽지 못하면 `null`이다. */
const listLogFiles = async (
  dir: string | null,
  extension: LogExtension,
): Promise<string[] | null> => {
  if (dir === null) return [];
  const names = await readdir(dir).catch((error: unknown) =>
    isMissing(error) ? [] : null,
  );

  return (
    names &&
    names
      .filter((name) => name.endsWith(extension))
      .sort()
      .map((name) => join(dir, name))
  );
};

/** 폴더를 읽지 못하면 비어 있다. */
export const findLogFiles = async (
  dir: string | null,
  extension: LogExtension,
): Promise<string[]> => (await listLogFiles(dir, extension)) ?? [];

/** `to`의 앞까지 읽는다. */
const readBytes = async (
  handle: FileHandle,
  from: number,
  to: number,
): Promise<Buffer> => {
  const length = to - from;
  const { buffer, bytesRead } = await handle.read(
    Buffer.alloc(length),
    0,
    length,
    from,
  );

  return buffer.subarray(0, bytesRead);
};

const FINGERPRINT_BYTES = 4096;

/** 자리 바로 앞의 바이트만 본다. 그보다 앞이 바뀐 것은 모른다. */
export const fingerprintBefore = async (
  handle: FileHandle,
  end: number,
): Promise<string> =>
  createHash("sha256")
    .update(await readBytes(handle, Math.max(0, end - FINGERPRINT_BYTES), end))
    .digest("hex");

/** 줄바꿈으로 끝난 줄만 푼 값이다. `end`는 마지막 줄바꿈의 다음이다. */
type ReadSoFar<Parsed> = {
  size: number;
  mtimeMs: number;
  end: number;
  fingerprint: string;
  parsed: Parsed[];
};
type Parse<Parsed> = (line: LogLine) => Parsed[];

const canContinue = async <Parsed>(
  handle: FileHandle,
  { size, mtimeMs }: { size: number; mtimeMs: number },
  before: ReadSoFar<Parsed>,
): Promise<boolean> =>
  size === before.size
    ? mtimeMs === before.mtimeMs
    : size > before.size &&
      (await fingerprintBefore(handle, before.end)) === before.fingerprint;

const readLogFile = async <Parsed>(
  path: string,
  parse: Parse<Parsed>,
  before: ReadSoFar<Parsed> | undefined,
): Promise<{ soFar: ReadSoFar<Parsed>; unterminated: Parsed[] }> => {
  const handle = await open(path);
  const parseBytes = (bytes: Buffer) =>
    splitLines(bytes.toString("utf8")).flatMap((line) => parse(line));

  try {
    const { size, mtimeMs } = await handle.stat();
    const known: Pick<ReadSoFar<Parsed>, "end" | "parsed"> = before &&
    (await canContinue(handle, { size, mtimeMs }, before))
      ? before
      : { end: 0, parsed: [] };
    const bytes = await readBytes(handle, known.end, size);
    const terminatedBytes = bytes.lastIndexOf(NEWLINE) + 1;
    const end = known.end + terminatedBytes;

    return {
      soFar: {
        size,
        mtimeMs,
        end,
        fingerprint: await fingerprintBefore(handle, end),
        parsed: known.parsed.concat(
          parseBytes(bytes.subarray(0, terminatedBytes)),
        ),
      },
      unterminated: parseBytes(bytes.subarray(terminatedBytes)),
    };
  } finally {
    await handle.close();
  }
};

export type UnreadableLog = {
  /** 폴더가 없는 것은 기록이 없는 것이라 `false`다. */
  folder: boolean;
  /** 경로가 아니라 파일의 이름이다. */
  files: string[];
};

/**
 * 돌려준 함수는 부를 때마다 폴더를 다시 보고, 파일마다 앞에 읽은 뒤에 덧붙은 줄만 푼다.
 * `null`은 설정하지 않은 폴더다.
 */
export const createLogReader = <Parsed>(
  dir: string | null,
  extension: LogExtension,
  parse: Parse<Parsed>,
): (() => Promise<{ parsed: Parsed[]; unreadable: UnreadableLog }>) => {
  let readFiles = new Map<string, ReadSoFar<Parsed>>();

  return async () => {
    const found = await listLogFiles(dir, extension);
    const paths = found ?? [];
    const results = await Promise.all(
      paths.map(async (path) => {
        const read = await readLogFile(path, parse, readFiles.get(path)).catch(
          () => null,
        );

        return read && { path, ...read };
      }),
    );
    const files = results.filter((file) => file !== null);
    readFiles = new Map(files.map(({ path, soFar }) => [path, soFar]));

    return {
      parsed: files.flatMap(({ soFar, unterminated }) =>
        soFar.parsed.concat(unterminated),
      ),
      unreadable: {
        folder: found === null,
        files: paths
          .filter((path) => !readFiles.has(path))
          .map((path) => basename(path)),
      },
    };
  };
};

/** 같은 시각이 여럿이면 처음은 앞의 것, 마지막은 뒤의 것이다. */
export const firstAndLastOf = <Stamped extends { atMs: number }>(
  stamps: Stamped[],
): { first: Stamped | null; last: Stamped | null } => ({
  first: stamps.reduce<Stamped | null>(
    (first, stamp) =>
      first === null || stamp.atMs < first.atMs ? stamp : first,
    null,
  ),
  last: stamps.reduce<Stamped | null>(
    (last, stamp) => (last === null || stamp.atMs >= last.atMs ? stamp : last),
    null,
  ),
});
