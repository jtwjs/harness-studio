import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  appendFileSync,
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hookLine, writeRecords } from "../../fixtures/records.ts";
import { context } from "../test/bdd.ts";
import {
  type HookLine,
  type HookOutcome,
  createHookLogReader,
  sawTarget,
} from "./hook-log.ts";

const AT = "2026-12-01T10:00:00";

const sampleLine: HookLine = {
  at: AT,
  atMs: new Date(AT).getTime(),
  repo: "sample-repo",
  hook: "sample-guard",
  outcome: "blocked",
  word: "blocked",
  session: "sess-0001",
  test: false,
  call: null,
  branch: null,
  stage: null,
  stageBy: null,
  mainRepo: null,
  track: null,
};

const WORDS: Record<HookOutcome, string[]> = {
  passed: ["pass", "clean", "formatted", "paired", "scoring"],
  blocked: ["blocked"],
  asked: ["ask"],
  noticed: ["warn", "notice", "shown", "injected", "drift"],
  skipped: [
    "skip",
    "excluded",
    "ignore",
    "off",
    "nocfg",
    "nofile",
    "nogit",
    "noinput",
    "nolist",
    "norepo",
    "noseat",
    "notool",
    "notworktree",
    "noword",
    "nonhuman",
  ],
  unseen: ["error", "unknown", "badinput", "nofmt", "nopython", "noyaml"],
};

describe("훅 기록 읽기", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-hook-log-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const readLines = (lines: string[]) => {
    const dirs = writeRecords(root, {
      ruleLog: [],
      hookLog: lines,
      sessions: [],
      repos: [],
    });

    return createHookLogReader(dirs.hookLog)();
  };

  const rawDir = () => {
    const dir = join(root, "raw");
    mkdirSync(dir, { recursive: true });

    return dir;
  };

  const readText = (text: string) => {
    const dir = rawDir();
    writeFileSync(join(dir, "2026-12.tsv"), text);

    return createHookLogReader(dir)();
  };

  describe("줄의 칸", () => {
    context("일곱 칸인 옛 줄인 경우", () => {
      it("상세 칸의 글을 담지 않고 없는 칸을 빈 값으로 읽으며, 깨진 줄이나 더 있는 줄로 세지 않는다", async () => {
        const log = await readLines([hookLine()]);

        expect(log.lines).toEqual([sampleLine]);
        expect(log.brokenLines).toBe(0);
        expect(log.widerLines).toBe(0);
      });
    });

    context("아는 열네 칸 뒤에 칸이 하나 더 있는 경우", () => {
      it("아는 칸을 읽고 칸이 더 있는 줄의 수 1을 낸다", async () => {
        const context = {
          call: "toolu_sample_0001",
          branch: "feature/a",
          stage: "구현",
          stageBy: "script",
          mainRepo: "sample-repo",
          track: "sample-track",
        };
        const log = await readLines([
          hookLine({ ...context, extra: ["later"] }),
          hookLine(context),
        ]);

        const known = { ...sampleLine, ...context };
        expect(log.lines).toEqual([known, known]);
        expect(log.widerLines).toBe(1);
        expect(log.brokenLines).toBe(0);
      });
    });

    context("트랙 칸이 「모름」이고 나머지 새 칸이 빈 경우", () => {
      it("모두 빈 값으로 읽는다", async () => {
        const log = await readLines([hookLine({ track: "모름" })]);

        expect(log.lines).toEqual([sampleLine]);
      });
    });

    context("세션 칸이 없는 옛 줄이거나 세션 칸이 빈 경우", () => {
      it("세션을 빈 값으로 읽고 깨진 줄로 세지 않는다", async () => {
        const log = await readLines([
          hookLine({ session: undefined }),
          hookLine({ session: "" }),
        ]);

        const noSession = { ...sampleLine, session: null };
        expect(log.lines).toEqual([noSession, noSession]);
        expect(log.brokenLines).toBe(0);
        expect(log.widerLines).toBe(0);
      });
    });

    context("세션 칸이 시험 표시인 경우", () => {
      it("시험 줄로 가르고 세션은 빈 값으로 둔다", async () => {
        const log = await readLines([hookLine({ session: "test" })]);

        expect(log.lines).toEqual([
          { ...sampleLine, session: null, test: true },
        ]);
      });
    });

    context("출처가 적힌 줄이 섞인 경우", () => {
      it("그 줄을 빼고 출처마다 센 수를 낸다", async () => {
        const lineFrom = (origin: string) =>
          hookLine({ extra: ["call-sample", origin] });

        const log = await readLines([
          hookLine(),
          lineFrom("project"),
          lineFrom("gate"),
          lineFrom("gate"),
          lineFrom("later-origin"),
        ]);

        expect(log.lines).toEqual([sampleLine]);
        expect(log.outsideLines).toEqual({ project: 1, gate: 2, other: 1 });
      });
    });

    context("게이트의 줄이 통과 · 막힘 · 건너뜀 · 오류로 끝난 경우", () => {
      it("걸린 시간을 뺀 시작한 때와 결과 · 까닭 · 세션을 파일의 차례로 낸다", async () => {
        const gateLine = (word: string, ms: number, detail: string) =>
          hookLine({
            hook: "tests-pass",
            word,
            ms,
            detail,
            call: "",
            origin: "gate",
          });
        const startedMs = new Date(AT).getTime();

        const log = await readLines([
          gateLine("pass", 4200, ""),
          gateLine("blocked", 1000, "failed"),
          gateLine("skip", 0, "prci"),
          gateLine("error", 0, "later-word"),
        ]);

        expect(log.gateLines).toEqual([
          {
            name: "tests-pass",
            outcome: "passed",
            reason: null,
            startedMs: startedMs - 4200,
            session: "sess-0001",
          },
          {
            name: "tests-pass",
            outcome: "blocked",
            reason: "failed",
            startedMs: startedMs - 1000,
            session: "sess-0001",
          },
          {
            name: "tests-pass",
            outcome: "skipped",
            reason: "prci",
            startedMs,
            session: "sess-0001",
          },
          {
            name: "tests-pass",
            outcome: "unseen",
            reason: "later-word",
            startedMs,
            session: "sess-0001",
          },
        ]);
        expect(log.lines).toEqual([]);
      });
    });

    context("게이트 줄의 걸린 시간이 비었거나 수가 아닌 경우", () => {
      it("적힌 때를 시작한 때로 본다", async () => {
        const gateText = (ms: string) =>
          `${AT}\tsample-repo\ttests-pass\tpass\t${ms}\t\tsess-0001\t\tgate\n`;

        const log = await readText(gateText("") + gateText("later"));

        expect(log.gateLines.map(({ startedMs }) => startedMs)).toEqual([
          new Date(AT).getTime(),
          new Date(AT).getTime(),
        ]);
      });
    });

    context("게이트 줄의 세션 칸이 시험 표시인 경우", () => {
      it("게이트 줄에서 뺀다", async () => {
        const log = await readLines([
          hookLine({ session: "test", call: "", origin: "gate" }),
        ]);

        expect(log.gateLines).toEqual([]);
      });
    });

    context("칸이 모자란 줄과 시각을 읽을 수 없는 줄이 섞인 경우", () => {
      it("나머지를 읽고 건너뛴 수 2를 낸다", async () => {
        const log = await readLines([
          hookLine(),
          "2026-12-01T10:00:00\tsample-repo\tsample-guard",
          hookLine({ at: "not a time" }),
        ]);

        expect(log.lines).toEqual([sampleLine]);
        expect(log.brokenLines).toBe(2);
      });
    });
  });

  describe("결과 낱말", () => {
    const outcomes = Object.keys(WORDS) as HookOutcome[];

    for (const outcome of outcomes) {
      context(`${outcome} 묶음의 낱말인 경우`, () => {
        it("그 묶음으로 가른다", async () => {
          const words = WORDS[outcome];
          const log = await readLines(words.map((word) => hookLine({ word })));

          expect(log.lines.map((line) => [line.word, line.outcome])).toEqual(
            words.map((word) => [word, outcome]),
          );
        });
      });
    }

    context("표에 없는 낱말인 경우", () => {
      it("못 본 줄로 가른다", async () => {
        const log = await readLines([
          hookLine({ word: "unlisted" }),
          hookLine({ word: "passing" }),
          hookLine({ word: "nobrandnew" }),
        ]);

        expect(log.lines.map((line) => line.outcome)).toEqual([
          "unseen",
          "unseen",
          "unseen",
        ]);
        expect(log.brokenLines).toBe(0);
      });
    });

    context("건너뜀인데 상세 칸의 글이 오류 한 낱말인 경우", () => {
      it("못 본 줄로 가른다", async () => {
        const log = await readLines([
          hookLine({ word: "skip", detail: "error" }),
        ]);

        expect(log.lines.map((line) => line.outcome)).toEqual(["unseen"]);
      });
    });

    context(
      "건너뜀이고 상세 칸의 글에 오류라는 낱말이 섞여 있기만 한 경우",
      () => {
        it("건너뛴 줄로 가른다", async () => {
          const log = await readLines([
            hookLine({ word: "skip", detail: "no error pattern file" }),
          ]);

          expect(log.lines.map((line) => line.outcome)).toEqual(["skipped"]);
        });
      },
    );

    it("통과 · 막음 · 물음 · 알림만 대상을 본 줄이다", () => {
      const outcomesThatSaw = outcomes.filter((outcome) => sawTarget(outcome));

      expect(outcomesThatSaw).toEqual([
        "passed",
        "blocked",
        "asked",
        "noticed",
      ]);
    });
  });

  describe("파일", () => {
    context("달마다 파일이 나뉘어 있고 다른 꼴의 파일이 섞인 경우", () => {
      it("기록 파일만 이름 차례로 읽고 처음과 마지막 시각을 낸다", async () => {
        const november = "2026-11-30T23:00:00";
        const december = "2026-12-02T08:00:00";
        const dirs = writeRecords(root, {
          ruleLog: [],
          hookLog: [hookLine({ at: december }), hookLine({ at: november })],
          sessions: [],
          repos: [],
        });
        writeFileSync(join(dirs.hookLog, "notes.txt"), "not a record\n");

        const log = await createHookLogReader(dirs.hookLog)();

        expect(log.lines.map((line) => line.at)).toEqual([november, december]);
        expect(log.first).toBe(november);
        expect(log.last).toBe(december);
        expect(log.brokenLines).toBe(0);
      });
    });

    context("읽은 뒤에 이른 시각의 줄과 깨진 줄이 덧붙은 경우", () => {
      it("처음부터 읽은 것과 같은 값을 낸다", async () => {
        const dir = rawDir();
        const file = join(dir, "2026-12.tsv");
        writeFileSync(file, `${hookLine()}\n`);
        const read = createHookLogReader(dir);
        await read();
        const early = "2026-11-30T23:00:00";
        appendFileSync(
          file,
          `${hookLine({ at: early })}\n${hookLine({ origin: "gate" })}\n깨진 줄\n`,
        );
        const log = await read();

        expect(log).toEqual(await createHookLogReader(dir)());
        expect(log).toMatchObject({
          first: early,
          brokenLines: 1,
          outsideLines: { gate: 1 },
        });
      });
    });

    context("마지막 줄이 줄바꿈 없이 칸이 모자란 채 끊겨 있는 경우", () => {
      it("쓰는 중인 줄로 보고 세지 않는다", async () => {
        const log = await readText(`${hookLine()}\n2026-12-01T10:00:01\tsam`);

        expect(log.lines).toHaveLength(1);
        expect(log.brokenLines).toBe(0);
      });
    });

    context("읽을 권한이 없는 파일 하나와 읽히는 파일 하나가 있는 경우", () => {
      it("읽히는 파일의 줄을 읽고 못 읽은 파일의 수 1을 낸다", async () => {
        const dir = rawDir();
        const locked = join(dir, "2026-11.tsv");
        writeFileSync(locked, `${hookLine()}\n`);
        writeFileSync(join(dir, "2026-12.tsv"), `${hookLine()}\n`);
        chmodSync(locked, 0o000);

        const log = await createHookLogReader(dir)();
        chmodSync(locked, 0o600);

        expect(log.lines).toEqual([sampleLine]);
        expect(log.unreadableFiles).toBe(1);
      });
    });

    context("폴더가 없는 경우", () => {
      it("예외 없이 빈 기록을 낸다", async () => {
        const log = await createHookLogReader(join(root, "nowhere"))();

        expect(log).toEqual({
          lines: [],
          brokenLines: 0,
          widerLines: 0,
          outsideLines: { project: 0, gate: 0, other: 0 },
          gateLines: [],
          unreadableFiles: 0,
          first: null,
          last: null,
        });
      });
    });
  });
});
