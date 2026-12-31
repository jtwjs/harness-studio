import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { context } from "../test/bdd.ts";
import { readBaseBranches } from "./base-branch.ts";

describe("레포의 기준 브랜치", () => {
  let clone: string;

  beforeEach(() => {
    clone = mkdtempSync(join(tmpdir(), "pb-base-branch-"));
  });

  afterEach(() => {
    rmSync(clone, { recursive: true, force: true });
  });

  const writeSettings = (text: string) => {
    mkdirSync(join(clone, ".claude"), { recursive: true });
    writeFileSync(join(clone, ".claude", "harness.json"), text);
  };

  context("하네스 설정에 이름이 적힌 경우", () => {
    it("그 이름만 낸다", async () => {
      writeSettings(JSON.stringify({ git: { baseBranch: "develop" } }));

      expect(await readBaseBranches(clone)).toEqual(["develop"]);
    });
  });

  context("설정이 없거나 깨졌거나 이름이 빈 경우", () => {
    it("흔히 쓰는 두 이름을 낸다", async () => {
      const usual = ["main", "master"];

      expect(await readBaseBranches(clone)).toEqual(usual);
      for (const text of [
        "{",
        "[]",
        JSON.stringify({ git: {} }),
        JSON.stringify({ git: { baseBranch: "" } }),
      ]) {
        writeSettings(text);
        expect(await readBaseBranches(clone)).toEqual(usual);
      }
    });
  });
});
