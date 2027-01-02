import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { denyLine, hookLine, writeRecords } from "../../fixtures/records.ts";
import { context } from "../test/bdd.ts";
import { createHookLogReader } from "./hook-log.ts";
import { isRemovedBlock, withoutRemovedHooks } from "./removed-hooks.ts";
import { createRuleLogReader } from "./rule-log.ts";

describe("지운 훅의 줄이 든 기록", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-removed-hooks-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const readWithout = async (records: {
    ruleLog?: string[];
    hookLog?: string[];
  }) => {
    const dirs = writeRecords(root, {
      ruleLog: [],
      hookLog: [],
      sessions: [],
      repos: [],
      ...records,
    });
    const [ruleLog, hookLog] = await Promise.all([
      createRuleLogReader(dirs.ruleLog)(),
      createHookLogReader(dirs.hookLog)(),
    ]);

    return withoutRemovedHooks({ ruleLog, hookLog });
  };

  context("막음 줄과 통과 줄이 있는 경우", () => {
    it("둘 다 빼고 다른 훅의 줄은 남긴다", async () => {
      const { hookLog } = await readWithout({
        hookLog: [
          hookLine({ hook: "whole-read", word: "blocked" }),
          hookLine({ hook: "whole-read", word: "pass" }),
          hookLine({ hook: "whole-reader", word: "pass" }),
        ],
      });

      expect(hookLog.lines.map(({ hook }) => hook)).toEqual(["whole-reader"]);
    });
  });

  context("거절 줄이 있는 경우", () => {
    it("훅 칸이나 규칙 값이 그 이름인 줄을 빼고 뺀 부른 번호를 낸다", async () => {
      const { ruleLog, removedCalls } = await readWithout({
        ruleLog: [
          denyLine({ hook: "whole-read", rule: "other", call: "toolu_1" }),
          denyLine({ hook: undefined, rule: "whole-read", call: "toolu_2" }),
          denyLine({ hook: undefined, rule: "whole-read/a", call: "toolu_3" }),
          denyLine({ hook: undefined, rule: "whole-reader", call: "toolu_4" }),
          denyLine({ hook: "sample-guard", call: "toolu_5" }),
        ],
      });

      expect(ruleLog.denies.map(({ call }) => call)).toEqual([
        "toolu_4",
        "toolu_5",
      ]);
      expect([...removedCalls].toSorted()).toEqual([
        "toolu_1",
        "toolu_2",
        "toolu_3",
      ]);
    });
  });
});

describe("부른 번호가 없는 막힌 결과의 글", () => {
  context("지운 훅의 막음 머리말로 시작하는 경우", () => {
    it("지운 훅의 막음으로 본다", () => {
      expect(isRemovedBlock("[whole-read] 막음: 만든 까닭")).toBe(true);
    });
  });

  context("머리말이 글 가운데 인용됐거나 다른 훅의 것인 경우", () => {
    it("지운 훅의 막음으로 보지 않는다", () => {
      const texts = [
        "만든 글에 [whole-read] 막음: 이 인용됐다",
        "[sample-guard] 막음: 만든 까닭",
      ];

      expect(texts.filter(isRemovedBlock)).toEqual([]);
    });
  });
});
