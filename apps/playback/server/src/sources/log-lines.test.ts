import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  appendFileSync,
  chmodSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { context } from "../test/bdd.ts";
import { createLogReader, type LogLine } from "./log-lines.ts";

const keep = (line: LogLine) => [line];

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

      expect(await createLogReader(dir, ".tsv", keep)()).toEqual({
        parsed: [
          { text: "first", unterminated: false },
          { text: "second", unterminated: true },
          { text: "third", unterminated: false },
          { text: "fourth", unterminated: true },
        ],
        unreadable: { folder: false, files: [] },
      });
    });
  });

  context("한 번 읽은 뒤 줄이 덧붙은 경우", () => {
    it("덧붙은 줄만 풀고, 앞에 낸 값은 바꾸지 않는다", async () => {
      const file = join(dir, "2026-12.tsv");
      writeFileSync(file, "first\nsecond\n");
      const opened: string[] = [];
      const read = createLogReader(dir, ".tsv", ({ text }) => {
        opened.push(text);

        return [text];
      });
      const before = await read();
      appendFileSync(file, "셋째\n");
      const after = await read();

      expect(opened).toEqual(["first", "second", "셋째"]);
      expect(before.parsed).toEqual(["first", "second"]);
      expect(after.parsed).toEqual(["first", "second", "셋째"]);
    });
  });

  /** 이어 읽은 값이 틀리면 막음과 위반의 수가 조용히 틀린다. */
  describe("읽은 뒤 바뀐 기록", () => {
    const NOVEMBER = "2026-11.tsv";
    const DECEMBER = "2026-12.tsv";
    const write = (name: string, text: string) =>
      writeFileSync(join(dir, name), text);
    const append = (name: string, text: string) =>
      appendFileSync(join(dir, name), text);

    it.each<[string, () => void, string[]]>([
      ["그대로 둠", () => {}, ["a", "b", "c", "끊긴"]],
      [
        "끊긴 줄을 마저 씀",
        () => append(DECEMBER, " 줄\nd\n"),
        ["a", "b", "c", "끊긴 줄", "d"],
      ],
      [
        "앞 달의 파일에 덧붙임",
        () => append(NOVEMBER, "b2\n"),
        ["a", "b", "b2", "c", "끊긴"],
      ],
      ["파일이 짧아짐", () => write(DECEMBER, "z\n"), ["a", "b", "z"]],
      [
        "앞을 바꿔 더 길게 다시 씀",
        () => write(DECEMBER, "x\ny\n다시 쓴 줄\n"),
        ["a", "b", "x", "y", "다시 쓴 줄"],
      ],
      [
        "같은 크기로 다시 씀",
        () => write(DECEMBER, "C\n끊긴"),
        ["a", "b", "C", "끊긴"],
      ],
      ["파일을 지움", () => rmSync(join(dir, NOVEMBER)), ["c", "끊긴"]],
      [
        "달이 바뀌어 새 파일이 생김",
        () => write("2027-01.tsv", "n\n"),
        ["a", "b", "c", "끊긴", "n"],
      ],
    ])("%s: 처음부터 읽은 값과 같다", async (_, change, texts) => {
      write(NOVEMBER, "a\nb\n");
      write(DECEMBER, "c\n끊긴");
      const read = createLogReader(dir, ".tsv", keep);
      await read();
      change();
      const again = await read();

      expect(again).toEqual(await createLogReader(dir, ".tsv", keep)());
      expect(again.parsed.map(({ text }) => text)).toEqual(texts);
    });

    context("읽을 권한을 잃었다가 되찾은 경우", () => {
      it("잃은 동안은 못 읽은 것으로 세고, 그 뒤에는 다시 낸다", async () => {
        const file = join(dir, DECEMBER);
        write(DECEMBER, "c\n");
        const read = createLogReader(dir, ".tsv", keep);
        await read();
        chmodSync(file, 0o000);
        const locked = await read();
        chmodSync(file, 0o600);

        expect(locked).toEqual({
          parsed: [],
          unreadable: { folder: false, files: [DECEMBER] },
        });
        expect(await read()).toEqual({
          parsed: [{ text: "c", unterminated: false }],
          unreadable: { folder: false, files: [] },
        });
      });
    });
  });
});
