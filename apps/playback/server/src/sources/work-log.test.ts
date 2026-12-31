import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stageLine, trackLine } from "../../fixtures/records.ts";
import { context } from "../test/bdd.ts";
import { readWorkLog } from "./work-log.ts";

const AT = "2026-12-01T10:00:00+09:00";
const LATER = "2026-12-01T11:00:00+09:00";

const sampleTitle = {
  repo: "sample-repo",
  track: "sample-track",
  title: "만든 이름",
  atMs: Date.parse(AT),
};
const sampleStage = {
  repo: "sample-repo",
  track: "sample-track",
  branch: "feature/sample",
  stage: "구현",
  todo: "만든 할 일",
  why: "만든 이유",
  atMs: Date.parse(AT),
};
const EMPTY = { titles: [], stages: [], brokenLines: 0 };

describe("작업 기록 읽기", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-work-log-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const writeText = (text: string) => {
    const file = join(root, "work-log.jsonl");
    writeFileSync(file, text);

    return file;
  };

  const writeLines = (lines: string[]) =>
    writeText(lines.map((line) => `${line}\n`).join(""));

  context(
    "이름이 적힌 줄과 할 일이 없는 단계의 줄과 읽히지 않는 줄이 있는 경우",
    () => {
      it("이름과 할 일을 글자 그대로 내고 건너뛴 수 1을 낸다", async () => {
        const file = writeLines([
          "{not json",
          trackLine(),
          stageLine({ do: "할 일 없음", why: "이유 없음" }),
        ]);

        expect(await readWorkLog(file)).toEqual({
          titles: [sampleTitle],
          stages: [{ ...sampleStage, todo: "할 일 없음", why: "이유 없음" }],
          brokenLines: 1,
        });
      });
    },
  );

  context("한 트랙의 이름이 두 번 적힌 경우", () => {
    it("고르지 않고 줄의 차례대로 둘 다 낸다", async () => {
      const file = writeLines([
        trackLine(),
        trackLine({ t: LATER, title: "고친 이름" }),
      ]);

      expect((await readWorkLog(file)).titles).toEqual([
        sampleTitle,
        { ...sampleTitle, title: "고친 이름", atMs: Date.parse(LATER) },
      ]);
    });
  });

  context("단계의 줄에 트랙과 브랜치가 없는 경우", () => {
    it("없는 칸을 빈 값으로 낸다", async () => {
      const file = writeLines([
        stageLine({ track: undefined, branch: undefined }),
      ]);

      expect(await readWorkLog(file)).toEqual({
        ...EMPTY,
        stages: [{ ...sampleStage, track: null, branch: null }],
      });
    });
  });

  context("트랙을 「모름」으로 적은 단계의 줄인 경우", () => {
    it("트랙을 빈 값으로 내고 브랜치는 그대로 낸다", async () => {
      const file = writeLines([stageLine({ track: "모름" })]);

      expect((await readWorkLog(file)).stages).toEqual([
        { ...sampleStage, track: null },
      ]);
    });
  });

  context("꼭 있어야 할 값이 없는 줄이 있는 경우", () => {
    it("건너뛰어 센다", async () => {
      const file = writeLines([
        trackLine({ title: undefined }),
        stageLine({ stage: undefined }),
        stageLine({ t: "not a time" }),
        trackLine(),
      ]);

      expect(await readWorkLog(file)).toEqual({
        ...EMPTY,
        titles: [sampleTitle],
        brokenLines: 3,
      });
    });
  });

  context("모르는 종류의 줄과 쓰는 중인 마지막 줄이 있는 경우", () => {
    it("깨진 줄로 세지 않고 지나간다", async () => {
      const file = writeText(
        `${JSON.stringify({ t: AT, kind: "새 종류" })}\n${trackLine()}\n{"t":`,
      );

      expect(await readWorkLog(file)).toEqual({
        ...EMPTY,
        titles: [sampleTitle],
      });
    });
  });

  context("파일이 정해지지 않았거나 없는 경우", () => {
    it("예외 없이 빈 값을 낸다", async () => {
      expect(await readWorkLog(null)).toEqual(EMPTY);
      expect(await readWorkLog(join(root, "nowhere.jsonl"))).toEqual(EMPTY);
    });
  });
});
