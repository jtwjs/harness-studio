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
import {
  denyLine,
  judgeLine,
  loadLine,
  signalLine,
  writeRecords,
} from "../../fixtures/records.ts";
import { context } from "../test/bdd.ts";
import { createRuleLogReader } from "./rule-log.ts";

const DENY_AT = "2026-12-01T10:00:00+09:00";
const JUDGE_AT = "2026-12-01T11:00:00+09:00";
const LOAD_AT = "2026-12-01T09:00:00+09:00";

const sampleDeny = {
  t: DENY_AT,
  atMs: Date.parse(DENY_AT),
  repo: "sample-repo",
  session: "sess-0001",
  rule: "sample-guard/pattern-a",
  tool: "Bash",
  call: "toolu_sample_0001",
  branch: "feature/sample",
  dir: "sample-repo",
  hook: "sample-guard",
  origin: null,
  harness: "0.0.0",
};

const withKeys = (line: string, extra: Record<string, unknown>) =>
  JSON.stringify({ ...JSON.parse(line), ...extra });

describe("규칙 기록 읽기", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-rule-log-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const readLines = (lines: string[]) => {
    const dirs = writeRecords(root, {
      ruleLog: lines,
      hookLog: [],
      sessions: [],
      repos: [],
    });

    return createRuleLogReader(dirs.ruleLog)();
  };

  const readText = (text: string) => {
    const dir = join(root, "raw");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "2026-12.jsonl"), text);

    return createRuleLogReader(dir)();
  };

  describe("거절 줄", () => {
    context("모르는 키가 하나 더 있는 경우", () => {
      it("아는 키로 읽고 건너뛴 줄로 세지 않는다", async () => {
        const log = await readLines([withKeys(denyLine(), { brandNew: 1 })]);

        expect(log.denies).toEqual([sampleDeny]);
        expect(log.brokenLines).toBe(0);
        expect(log.unreadKinds).toEqual([]);
      });
    });

    context("세션과 부른 번호 같은 덧붙는 키가 없는 경우", () => {
      it("없는 키를 빈 값으로 두고 읽는다", async () => {
        const line = denyLine({
          session: undefined,
          call: undefined,
          branch: undefined,
          dir: undefined,
          hook: undefined,
          harness: undefined,
        });
        const log = await readLines([line]);

        expect(log.denies).toEqual([
          {
            ...sampleDeny,
            session: null,
            call: null,
            branch: null,
            dir: null,
            hook: null,
            harness: null,
          },
        ]);
      });
    });
  });

  describe("판정 줄", () => {
    context("에이전트가 판정한 줄인 경우", () => {
      it("단계와 결과를 아는 키로 읽는다", async () => {
        const log = await readLines([judgeLine()]);

        expect(log.judgments).toEqual([
          {
            t: JUDGE_AT,
            atMs: Date.parse(JUDGE_AT),
            repo: "sample-repo",
            session: "sess-0001",
            stage: "구현",
            rule: "sample-rule-id",
            result: "어김",
            call: "agent-sample-01",
            nth: 1,
            branch: "feature/sample",
            where: "sample.ts:1",
          },
        ]);
      });
    });

    context("어긴 자리가 없거나 글자가 아닌 줄인 경우", () => {
      it("자리를 모르는 판정으로 읽고 깨진 줄로 세지 않는다", async () => {
        const log = await readLines([
          withKeys(judgeLine(), { where: undefined }),
          withKeys(judgeLine(), { where: null }),
          withKeys(judgeLine(), { where: 12 }),
        ]);

        expect(log.judgments.map(({ where }) => where)).toEqual([
          null,
          null,
          null,
        ]);
        expect(log.brokenLines).toBe(0);
      });
    });

    context("판정 줄과 실림 줄에 모르는 키가 있는 경우", () => {
      it("둘 다 세고 건너뛴 줄로 세지 않는다", async () => {
        const log = await readLines([
          withKeys(judgeLine(), { brandNew: { deep: 1 } }),
          withKeys(loadLine(), { brandNew: ["a"] }),
        ]);

        expect(log.judgments).toHaveLength(1);
        expect(log.loads).toHaveLength(1);
        expect(log.brokenLines).toBe(0);
        expect(log.unreadKinds).toEqual([]);
      });
    });

    context("훅이 판정을 못 받았다고 적은 줄인 경우", () => {
      it("판정에 넣지 않고 건너뛴 줄로도 세지 않는다", async () => {
        const log = await readLines([
          judgeLine({ source: "hook", result: "판정 없음" }),
          judgeLine({ source: "hook", result: "답 없음" }),
          judgeLine({ source: "hook", result: "모르는 id" }),
        ]);

        expect(log.judgments).toEqual([]);
        expect(log.brokenLines).toBe(0);
      });
    });

    context(
      "볼 규칙이 없어 판정을 부르지 않았다고 스크립트가 적은 줄인 경우",
      () => {
        it("판정에도 건너뛴 줄에도 세지 않는다", async () => {
          const noRule = {
            source: "script",
            result: "규칙 없음",
            rule: undefined,
            nth: undefined,
            call: undefined,
          };
          const log = await readLines([
            withKeys(judgeLine(), { ...noRule, why: "id 없음" }),
            withKeys(judgeLine(), { ...noRule, why: "볼 것 없음" }),
            withKeys(judgeLine(), { ...noRule, at: "계획" }),
          ]);

          expect(log.judgments).toEqual([]);
          expect(log.brokenLines).toBe(0);
          expect(log.unreadKinds).toEqual([]);
        });
      },
    );

    context("에이전트가 적은 결과가 아는 낱말이 아닌 경우", () => {
      it("건너뛴 줄로 센다", async () => {
        const log = await readLines([
          withKeys(judgeLine(), { result: "새 결과" }),
        ]);

        expect(log.judgments).toEqual([]);
        expect(log.brokenLines).toBe(1);
      });
    });
  });

  describe("실림 줄", () => {
    context("처음 실린 줄과 다시 실린 줄이 있는 경우", () => {
      it("다시 실린 것인지를 갈라 읽는다", async () => {
        const log = await readLines([
          loadLine(),
          loadLine({
            at: "다시 실음",
            file: undefined,
            reason: undefined,
            trigger: undefined,
          }),
        ]);

        const load = {
          t: LOAD_AT,
          atMs: Date.parse(LOAD_AT),
          repo: "sample-repo",
          session: "sess-0001",
          file: ".claude/rules/sample.md",
        };
        expect(log.loads).toEqual([
          { ...load, again: false },
          { ...load, file: null, again: true },
        ]);
      });
    });
  });

  context("언제 판정했는지 모른다고 적은 줄이 있는 경우", () => {
    it("깨진 줄이 아니라 읽지 않는 종류로 센다", async () => {
      const log = await readLines([judgeLine({ at: null }), judgeLine()]);

      expect(log.judgments).toHaveLength(1);
      expect(log.brokenLines).toBe(0);
      expect(log.unreadKinds).toEqual([{ kind: "때를 모르는 판정", lines: 1 }]);
    });
  });

  describe("깨진 줄", () => {
    context("읽을 수 없는 줄 둘이 섞인 경우", () => {
      it("나머지를 읽고 건너뛴 수 2를 낸다", async () => {
        const log = await readLines([
          denyLine(),
          "{not json",
          '"just a string"',
          judgeLine(),
        ]);

        expect(log.denies).toHaveLength(1);
        expect(log.judgments).toHaveLength(1);
        expect(log.brokenLines).toBe(2);
      });
    });

    context("꼭 있어야 할 키가 없는 경우", () => {
      it("그 줄을 건너뛴 줄로 센다", async () => {
        const log = await readLines([
          denyLine({ rule: undefined }),
          denyLine({ repo: undefined }),
          judgeLine({ result: undefined }),
          judgeLine({ rule: undefined }),
        ]);

        expect(log.denies).toEqual([]);
        expect(log.judgments).toEqual([]);
        expect(log.brokenLines).toBe(4);
      });
    });

    context("시각을 읽을 수 없는 경우", () => {
      it("그 줄을 건너뛴 줄로 센다", async () => {
        const log = await readLines([denyLine({ t: "not a time" })]);

        expect(log.denies).toEqual([]);
        expect(log.brokenLines).toBe(1);
      });
    });
  });

  describe("아직 읽지 않는 종류의 줄", () => {
    context("한 종류의 줄 셋이 섞인 경우", () => {
      it("건너뛴 수는 늘지 않고 그 종류의 이름과 수 3을 낸다", async () => {
        const unread = signalLine({ at: "관측" });
        const log = await readLines([unread, denyLine(), unread, unread]);

        expect(log.brokenLines).toBe(0);
        expect(log.unreadKinds).toEqual([{ kind: "관측", lines: 3 }]);
        expect(log.denies).toHaveLength(1);
      });
    });

    context("종류가 둘인 경우", () => {
      it("종류마다 따로 세어 이름의 글자 차례로 낸다", async () => {
        const log = await readLines([
          signalLine({ at: "새 종류" }),
          signalLine({ at: "관측" }),
          signalLine({ at: "관측" }),
        ]);

        expect(log.unreadKinds).toEqual([
          { kind: "관측", lines: 2 },
          { kind: "새 종류", lines: 1 },
        ]);
      });
    });

    context("신호 줄인 경우", () => {
      it("아는 종류라 어디에도 세지 않는다", async () => {
        const log = await readLines([signalLine()]);

        expect(log.unreadKinds).toEqual([]);
        expect(log.brokenLines).toBe(0);
      });
    });
  });

  describe("파일", () => {
    context(
      "읽은 뒤에 이른 시각의 거절과 모르는 종류의 줄이 덧붙은 경우",
      () => {
        it("처음부터 읽은 것과 같은 값을 낸다", async () => {
          const dir = join(root, "raw");
          const file = join(dir, "2026-12.jsonl");
          mkdirSync(dir, { recursive: true });
          writeFileSync(file, `${denyLine()}\n`);
          const read = createRuleLogReader(dir);
          await read();
          const early = "2026-11-30T23:00:00+09:00";
          appendFileSync(
            file,
            `${denyLine({ t: early })}\n${withKeys(denyLine(), { at: "새 종류" })}\n`,
          );
          const log = await read();

          expect(log).toEqual(await createRuleLogReader(dir)());
          expect(log).toMatchObject({
            first: early,
            unreadKinds: [{ kind: "새 종류", lines: 1 }],
          });
        });
      },
    );

    context("마지막 줄이 줄바꿈 없이 끊겨 있는 경우", () => {
      it("쓰는 중인 줄로 보고 세지 않는다", async () => {
        const log = await readText(`${denyLine()}\n{"t":"2026-12-01T10:0`);

        expect(log.denies).toHaveLength(1);
        expect(log.brokenLines).toBe(0);
      });
    });

    context("마지막 줄이 줄바꿈 없이 끝났지만 온전한 경우", () => {
      it("그 줄을 읽는다", async () => {
        const log = await readText(`${denyLine()}\n${judgeLine()}`);

        expect(log.judgments).toHaveLength(1);
      });
    });

    context("달마다 파일이 나뉘어 있고 다른 꼴의 파일이 섞인 경우", () => {
      it("기록 파일만 이름 차례로 읽고 처음과 마지막 시각을 낸다", async () => {
        const november = "2026-11-30T23:00:00+09:00";
        const december = "2026-12-02T08:00:00+09:00";
        const dirs = writeRecords(root, {
          ruleLog: [
            denyLine({ t: december }),
            denyLine({ t: november }),
            signalLine({ t: "2026-12-03T08:00:00+09:00" }),
          ],
          hookLog: [],
          sessions: [],
          repos: [],
        });
        writeFileSync(join(dirs.ruleLog, "notes.txt"), "{not json\n");

        const log = await createRuleLogReader(dirs.ruleLog)();

        expect(log.denies.map((deny) => deny.t)).toEqual([november, december]);
        expect(log.first).toBe(november);
        expect(log.last).toBe("2026-12-03T08:00:00+09:00");
        expect(log.brokenLines).toBe(0);
      });
    });

    context("읽을 권한이 없는 파일 하나와 읽히는 파일 하나가 있는 경우", () => {
      it("읽히는 파일의 줄을 읽고 못 읽은 파일의 수 1을 낸다", async () => {
        const dir = join(root, "raw");
        mkdirSync(dir, { recursive: true });
        const locked = join(dir, "2026-11.jsonl");
        writeFileSync(locked, `${denyLine()}\n`);
        writeFileSync(join(dir, "2026-12.jsonl"), `${denyLine()}\n`);
        chmodSync(locked, 0o000);

        const log = await createRuleLogReader(dir)();
        chmodSync(locked, 0o600);

        expect(log.denies).toEqual([sampleDeny]);
        expect(log.unreadableFiles).toBe(1);
        expect(log.unreadable).toEqual({
          folder: false,
          files: ["2026-11.jsonl"],
        });
      });
    });

    context("폴더를 읽을 권한이 없는 경우", () => {
      it("빈 기록과 가르도록 폴더를 못 읽었다고 낸다", async () => {
        const dir = join(root, "locked");
        mkdirSync(dir, { recursive: true });
        chmodSync(dir, 0o000);

        const log = await createRuleLogReader(dir)();
        chmodSync(dir, 0o700);

        expect(log.unreadable).toEqual({ folder: true, files: [] });
      });
    });

    context("폴더가 없는 경우", () => {
      it("예외 없이 빈 기록을 낸다", async () => {
        const log = await createRuleLogReader(join(root, "nowhere"))();

        expect(log).toEqual({
          denies: [],
          judgments: [],
          loads: [],
          brokenLines: 0,
          unreadKinds: [],
          unreadableFiles: 0,
          unreadable: { folder: false, files: [] },
          first: null,
          last: null,
        });
      });
    });
  });
});
