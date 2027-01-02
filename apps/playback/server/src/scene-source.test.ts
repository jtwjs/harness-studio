import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  agentText,
  denyLine,
  toolResult,
  toolUse,
} from "../fixtures/records.ts";
import type { SceneSourceResponse } from "./contract.ts";
import { readSceneSource } from "./scene-source.ts";
import { createHookLogReader } from "./sources/hook-log.ts";
import { createRuleLogReader } from "./sources/rule-log.ts";
import { context } from "./test/bdd.ts";

const SESSION = "sess-text";
const BLOCKED = "toolu_text_blocked";
const NOW = new Date("2026-12-01T03:00:00.000Z");

let dir: string;

const piece = (text: string) => ({ text, length: text.length, cut: false });

const blockedCall = (input: Record<string, unknown>, tool = "Bash") =>
  toolUse({
    sessionId: SESSION,
    message: "msg_blocked",
    call: BLOCKED,
    tool,
    input,
    timestamp: "2026-12-01T01:00:00.000Z",
  });
const said = toolResult({
  sessionId: SESSION,
  call: BLOCKED,
  failed: true,
  content: "막은 까닭의 글",
  timestamp: "2026-12-01T01:00:01.000Z",
});
const nextCall = (input: Record<string, unknown>, tool: string) =>
  toolUse({
    sessionId: SESSION,
    message: "msg_next",
    call: "toolu_text_next",
    tool,
    input,
    timestamp: "2026-12-01T01:00:02.000Z",
  });

const sourceOf = async (lines: string[]) => {
  const file = join(dir, `${SESSION}.jsonl`);
  writeFileSync(file, lines.map((line) => `${line}\n`).join(""));
  const source = await readSceneSource(
    {
      ruleLog: await createRuleLogReader(join(dir, "rule-log"))(),
      hookLog: await createHookLogReader(null)(),
      sessionFiles: new Map([[SESSION, file]]),
    },
    BLOCKED,
    () => NOW,
  );
  if (typeof source === "string") throw new Error(source);

  return source;
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-scene-source-"));
  mkdirSync(join(dir, "rule-log"));
  writeFileSync(
    join(dir, "rule-log", "2026-12.jsonl"),
    `${denyLine({ session: SESSION, call: BLOCKED })}\n`,
  );
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("막힌 장면의 글", () => {
  context("막힌 행동이 파일 쓰기이고 다음 행동이 파일 고치기인 경우", () => {
    it("경로와 쓴 내용, 경로와 고치기 전과 고친 뒤를 낸다", async () => {
      const body = await sourceOf([
        blockedCall({ file_path: "/work/a.ts", content: "새 글" }, "Write"),
        said,
        nextCall(
          { file_path: "/work/a.ts", old_string: "앞", new_string: "뒤" },
          "Edit",
        ),
      ]);

      expect(body).toMatchObject({
        blocked: {
          tool: "Write",
          kind: "write",
          path: "/work/a.ts",
          content: piece("새 글"),
        },
        next: {
          tool: "Edit",
          kind: "edit",
          path: "/work/a.ts",
          before: piece("앞"),
          after: piece("뒤"),
        },
      });
    });
  });

  context("다음 행동이 명령도 쓰기도 고치기도 아닌 경우", () => {
    const cases: {
      when: string;
      tool: string;
      input: Record<string, unknown>;
      next: SceneSourceResponse["next"];
    }[] = [
      {
        when: "시작 줄과 줄 수를 준 파일 읽기",
        tool: "Read",
        input: { file_path: "/work/a.ts", offset: 41, limit: 80 },
        next: {
          tool: "Read",
          kind: "path",
          path: "/work/a.ts",
          range: { offset: 41, limit: 80, pages: null },
        },
      },
      {
        when: "쪽을 준 파일 읽기",
        tool: "Read",
        input: { file_path: "/work/a.pdf", pages: "1-5" },
        next: {
          tool: "Read",
          kind: "path",
          path: "/work/a.pdf",
          range: { offset: null, limit: null, pages: "1-5" },
        },
      },
      {
        when: "범위가 없는 파일 읽기",
        tool: "Read",
        input: { file_path: "/work/a.ts" },
        next: { tool: "Read", kind: "path", path: "/work/a.ts", range: null },
      },
      {
        when: "경로가 없는 도구",
        tool: "SampleTool",
        input: { query: "찾을 글" },
        next: {
          tool: "SampleTool",
          kind: "input",
          path: null,
          input: piece('{"query":"찾을 글"}'),
        },
      },
      {
        when: "경로와 다른 값을 같이 준 도구",
        tool: "SampleTool",
        input: { file_path: "/work/a.ts", mode: "x" },
        next: {
          tool: "SampleTool",
          kind: "input",
          path: "/work/a.ts",
          input: piece('{"file_path":"/work/a.ts","mode":"x"}'),
        },
      },
    ];

    for (const { when, tool, input, next } of cases) {
      it(`${when}의 꼴로 낸다`, async () => {
        const body = await sourceOf([
          blockedCall({ command: "echo first" }),
          said,
          nextCall(input, tool),
        ]);

        expect(body.next).toEqual(next);
      });
    }
  });

  context("막힌 행동과 다음 행동에 저마다 말과 설명이 있는 경우", () => {
    it("막힌 행동의 말과 설명만 낸다", async () => {
      const body = await sourceOf([
        agentText({
          sessionId: SESSION,
          message: "msg_blocked",
          text: "한꺼번에 담는다",
        }),
        blockedCall({ command: "sample all", description: "모두 담기" }),
        said,
        agentText({
          sessionId: SESSION,
          message: "msg_next",
          text: "하나씩 담는다",
        }),
        nextCall({ command: "sample one", description: "하나 담기" }, "Bash"),
      ]);

      expect(body).toMatchObject({
        description: "모두 담기",
        speech: { text: piece("한꺼번에 담는다"), calls: 1 },
      });
      expect(JSON.stringify(body)).not.toContain("하나씩 담는다");
      expect(JSON.stringify(body)).not.toContain("하나 담기");
    });
  });

  context("글이 8,000자를 넘는 경우", () => {
    it("앞 8,000자와 전체 글자 수와 잘렸다는 표시를 낸다", async () => {
      const body = await sourceOf([
        blockedCall({ command: "가".repeat(12_480) }),
        said,
      ]);

      expect(body.blocked).toEqual({
        tool: "Bash",
        kind: "command",
        command: { text: "가".repeat(8000), length: 12_480, cut: true },
      });
    });

    it("두 단위로 적히는 글자도 한 글자로 센다", async () => {
      const body = await sourceOf([
        blockedCall({ command: "😀".repeat(8001) }),
        said,
      ]);

      expect(body.blocked).toMatchObject({
        command: { text: "😀".repeat(8000), length: 8001, cut: true },
      });
    });
  });

  context("글이 꼭 8,000자인 경우", () => {
    it("다 내고 잘렸다고 하지 않는다", async () => {
      const text = "가".repeat(8000);
      const body = await sourceOf([blockedCall({ command: text }), said]);

      expect(body.blocked).toMatchObject({ command: piece(text) });
    });
  });
});
