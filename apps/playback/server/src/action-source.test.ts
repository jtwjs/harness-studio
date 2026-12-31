import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { copiedToolUse, toolResult, toolUse } from "../fixtures/records.ts";
import { readActionSource } from "./action-source.ts";
import { context } from "./test/bdd.ts";

const CALL = "toolu_source";

let dir: string;

const piece = (text: string) => ({ text, length: text.length, cut: false });
const read = (lines: string[]) => {
  const file = join(dir, "sample.jsonl");
  writeFileSync(file, lines.map((line) => `${line}\n`).join(""));

  return readActionSource(file, CALL);
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-action-source-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("행동 하나의 원문", () => {
  it("그 행동의 원문만 내고 앞뒤 행동과 도구의 결과는 싣지 않는다", async () => {
    const source = await read([
      toolUse({ call: "toolu_before", input: { command: "echo before" } }),
      toolUse({ call: CALL, input: { command: "echo own" } }),
      copiedToolUse({ call: CALL, input: { command: "echo own" } }),
      toolResult({ call: CALL, content: "만든 결과" }),
      toolUse({ call: "toolu_after", input: { command: "echo after" } }),
    ]);

    expect(source).toEqual({
      call: CALL,
      action: { tool: "Bash", kind: "command", command: piece("echo own") },
    });
  });

  it("파일 고치기는 고치기 전과 고친 뒤를 저마다 8,000자에서 자른다", async () => {
    const source = await read([
      toolUse({
        call: CALL,
        tool: "Edit",
        input: {
          file_path: "/work/a.ts",
          old_string: "앞",
          new_string: "뒤".repeat(8001),
        },
      }),
    ]);

    expect(source).toEqual({
      call: CALL,
      action: {
        tool: "Edit",
        kind: "edit",
        path: "/work/a.ts",
        before: piece("앞"),
        after: { text: "뒤".repeat(8000), length: 8001, cut: true },
      },
    });
  });

  context("그 행동이 파일에 없거나 파일이 없는 경우", () => {
    it("읽지 못했다고 낸다", async () => {
      expect(await read([toolUse({ call: "toolu_other" })])).toBe("unreadable");
      expect(await readActionSource(join(dir, "gone.jsonl"), CALL)).toBe(
        "unreadable",
      );
    });
  });
});
