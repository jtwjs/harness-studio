import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  agentText,
  copiedToolUse,
  toolResult,
  toolUse,
} from "../fixtures/records.ts";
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
      description: null,
      speech: null,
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
      description: null,
      speech: null,
    });
  });

  it("도구에 준 설명을 자르지 않고 낸다", async () => {
    const description = "테스트를 돌린다".repeat(1001);

    expect(
      await read([
        toolUse({ call: CALL, input: { command: "echo own", description } }),
      ]),
    ).toMatchObject({ description });
  });

  context("같은 응답에서 말 하나 뒤에 행동 둘을 부른 경우", () => {
    it("둘째 행동에도 그 말과 같이 부른 수 2를 낸다", async () => {
      expect(
        await read([
          agentText({ message: "msg_own", text: "왜 깨지는지 본다" }),
          toolUse({ message: "msg_own", call: "toolu_first" }),
          toolUse({ message: "msg_own", call: CALL }),
          toolUse({ message: "msg_next", call: "toolu_next" }),
        ]),
      ).toMatchObject({
        speech: { text: piece("왜 깨지는지 본다"), calls: 2 },
      });
    });
  });

  context("같은 응답의 말과 행동 사이에 다른 행동의 결과가 낀 경우", () => {
    it("그 말을 낸다", async () => {
      expect(
        await read([
          agentText({ message: "msg_own", text: "둘을 같이 본다" }),
          toolUse({ message: "msg_own", call: "toolu_first" }),
          toolResult({ call: "toolu_first", failed: false }),
          toolUse({ message: "msg_own", call: CALL }),
        ]),
      ).toMatchObject({ speech: { text: piece("둘을 같이 본다") } });
    });
  });

  context("앞 응답에만 말이 있는 경우", () => {
    it("말이 없다고 낸다", async () => {
      expect(
        await read([
          agentText({ message: "msg_before", text: "앞 행동의 까닭" }),
          toolUse({ message: "msg_before", call: "toolu_before" }),
          toolUse({ message: "msg_own", call: CALL }),
        ]),
      ).toMatchObject({ speech: null });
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
