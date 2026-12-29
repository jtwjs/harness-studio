import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export type LogLine = {
  text: string;
  /** 파일의 마지막 줄이고 줄바꿈이 없다. 기록하는 쪽이 아직 쓰는 중일 수 있다. */
  unterminated: boolean;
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
