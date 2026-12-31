import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { context } from "../test/bdd.ts";
import { readLogLines } from "./log-lines.ts";

describe("기록 폴더의 줄 모으기", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "pb-log-lines-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  context("줄바꿈 없이 끝난 파일이 앞 달과 이번 달에 하나씩 있는 경우", () => {
    it("이름 차례로 줄을 내고 파일마다 마지막 줄에 끊겼다는 표시를 붙인다", async () => {
      writeFileSync(join(dir, "2026-12.tsv"), "third\nfourth");
      writeFileSync(join(dir, "2026-11.tsv"), "first\n\nsecond");
      writeFileSync(join(dir, "2026-12.jsonl"), "other\n");

      const log = await readLogLines(dir, ".tsv");

      expect(log).toEqual({
        lines: [
          { text: "first", unterminated: false },
          { text: "second", unterminated: true },
          { text: "third", unterminated: false },
          { text: "fourth", unterminated: true },
        ],
        unreadableFiles: 0,
      });
    });
  });
});
