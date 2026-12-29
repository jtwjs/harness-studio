import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  toolResult,
  toolUse,
  userText,
  writeRecords,
} from "../../fixtures/records.ts";
import {
  findSessionFiles,
  findSubagentFiles,
  readCallSource,
  readSession,
  readStartFolder,
} from "./session-log.ts";

const CALL_MS = Date.parse("2026-12-01T01:00:00.000Z");
const RESULT_MS = Date.parse("2026-12-01T01:00:01.000Z");
const USER_MS = Date.parse("2026-12-01T01:00:05.000Z");

const sampleCall = {
  kind: "call",
  call: "toolu_sample_0001",
  message: "msg_sample_01",
  tool: "Bash",
  atMs: CALL_MS,
} as const;
const sampleResult = {
  kind: "result",
  call: "toolu_sample_0001",
  failed: true,
  atMs: RESULT_MS,
} as const;
const sampleUser = { kind: "user", atMs: USER_MS } as const;

const withKeys = (line: string, extra: Record<string, unknown>) =>
  JSON.stringify({ ...JSON.parse(line), ...extra });

const queuedText = (origin: string) =>
  JSON.stringify({
    type: "attachment",
    sessionId: "sess-0001",
    cwd: "/work/sample-repo",
    timestamp: "2026-12-01T01:00:05.000Z",
    attachment: {
      type: "queued_command",
      commandMode: "prompt",
      prompt: "sample text",
      origin: { kind: origin },
    },
  });

describe("세션 기록 읽기", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-session-log-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const writeText = (text: string) => {
    const file = join(root, "sample-project", "sess-0001.jsonl");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);

    return file;
  };

  const writeLines = (lines: string[]) =>
    writeText(lines.map((line) => `${line}\n`).join(""));

  describe("세션 파일 찾기", () => {
    describe("프로젝트 폴더가 둘이고 서브에이전트의 기록이 섞인 경우", () => {
      test("세션 번호마다 그 파일의 경로를 내고 서브에이전트의 기록은 뺀다", async () => {
        const dirs = writeRecords(root, {
          ruleLog: [],
          hookLog: [],
          sessions: [
            { project: "project-a", session: "sess-0001", lines: [toolUse()] },
            { project: "project-b", session: "sess-0002", lines: [toolUse()] },
          ],
          repos: [],
        });
        const subagents = join(
          dirs.sessions,
          "project-a",
          "sess-0001",
          "subagents",
        );
        mkdirSync(subagents, { recursive: true });
        writeFileSync(join(subagents, "agent-0001.jsonl"), `${toolUse()}\n`);

        const files = await findSessionFiles(dirs.sessions);

        expect([...files].sort()).toEqual([
          ["sess-0001", join(dirs.sessions, "project-a", "sess-0001.jsonl")],
          ["sess-0002", join(dirs.sessions, "project-b", "sess-0002.jsonl")],
        ]);
      });
    });

    describe("폴더가 없는 경우", () => {
      test("예외 없이 빈 표를 낸다", async () => {
        const files = await findSessionFiles(join(root, "nowhere"));

        expect(files.size).toBe(0);
      });
    });
  });

  describe("서브에이전트의 파일 찾기", () => {
    describe("기록이 아닌 파일과 하위 폴더가 섞인 경우", () => {
      test("바로 아래의 기록 파일만 이름 차례로 낸다", async () => {
        const subagents = join(root, "sess-0001", "subagents");
        mkdirSync(join(subagents, "deeper"), { recursive: true });
        for (const name of [
          "agent-b.jsonl",
          "agent-a.jsonl",
          "agent-a.meta.json",
          join("deeper", "agent-c.jsonl"),
        ]) {
          writeFileSync(join(subagents, name), "");
        }

        expect(await findSubagentFiles(join(root, "sess-0001.jsonl"))).toEqual([
          join(subagents, "agent-a.jsonl"),
          join(subagents, "agent-b.jsonl"),
        ]);
      });
    });

    describe("서브에이전트가 없는 세션인 경우", () => {
      test("빈 배열을 낸다", async () => {
        expect(await findSubagentFiles(join(root, "sess-0001.jsonl"))).toEqual(
          [],
        );
      });
    });
  });

  describe("세션이 시작한 작업 폴더", () => {
    describe("작업 폴더가 없는 줄 뒤에 서로 다른 작업 폴더의 줄이 있는 경우", () => {
      test("작업 폴더가 있는 첫 줄의 값을 낸다", async () => {
        const file = writeLines([
          userText({ cwd: undefined }),
          "{not json",
          toolUse({ cwd: "/work/first" }),
          toolUse({ cwd: "/work/second" }),
        ]);

        expect(await readStartFolder(file)).toBe("/work/first");
      });
    });

    describe("작업 폴더가 있는 줄이 없거나 파일이 없는 경우", () => {
      test("빈 값을 낸다", async () => {
        const file = writeLines([userText({ cwd: undefined })]);

        expect(await readStartFolder(file)).toBeNull();
        expect(await readStartFolder(join(root, "nowhere.jsonl"))).toBeNull();
      });
    });
  });

  describe("행동의 차례", () => {
    describe("호출과 결과와 사람이 친 줄이 있는 경우", () => {
      test("파일의 줄 차례로 내고 글은 담지 않는다", async () => {
        const file = writeLines([
          toolUse(),
          toolResult(),
          userText(),
          toolResult({ call: "toolu_sample_0002", failed: false }),
        ]);

        expect(await readSession(file)).toEqual({
          events: [
            sampleCall,
            sampleResult,
            sampleUser,
            { ...sampleResult, call: "toolu_sample_0002", failed: false },
          ],
          lastMs: RESULT_MS,
          brokenLines: 0,
        });
      });
    });

    describe("한 메시지의 호출 둘이 두 줄로 나뉘어 적힌 경우", () => {
      test("두 호출이 같은 메시지 번호를 가진다", async () => {
        const file = writeLines([
          toolUse(),
          toolResult(),
          toolUse({ call: "toolu_sample_0002" }),
        ]);
        const session = await readSession(file);

        expect(session?.events).toEqual([
          sampleCall,
          sampleResult,
          { ...sampleCall, call: "toolu_sample_0002" },
        ]);
      });
    });

    describe("모르는 종류의 줄과 모르는 키가 섞인 경우", () => {
      test("모르는 줄은 버리고 모르는 키는 두고 읽는다", async () => {
        const file = writeLines([
          JSON.stringify({ type: "brand-new", at: 1 }),
          withKeys(toolUse(), { brandNew: 1 }),
        ]);

        expect(await readSession(file)).toEqual({
          events: [sampleCall],
          lastMs: CALL_MS,
          brokenLines: 0,
        });
      });
    });
  });

  describe("사람이 친 줄", () => {
    const eventsOf = async (line: string) =>
      (await readSession(writeLines([line])))?.events;

    describe("사람이 쳤다는 표시가 있거나 표시가 없는 옛 글인 경우", () => {
      test("사람이 친 줄로 읽는다", async () => {
        const byHuman = withKeys(userText(), { origin: { kind: "human" } });

        expect(await eventsOf(byHuman)).toEqual([sampleUser]);
        expect(await eventsOf(userText({ content: "sample text" }))).toEqual([
          sampleUser,
        ]);
      });
    });

    describe("에이전트가 일하는 동안 사람이 친 글인 경우", () => {
      test("사람이 친 줄로 읽는다", async () => {
        expect(await eventsOf(queuedText("human"))).toEqual([sampleUser]);
      });
    });

    describe("사람이 일을 끊은 표시이거나 사람이 친 명령인 경우", () => {
      test("사람이 친 줄로 읽는다", async () => {
        const texts = [
          "[Request interrupted by user]",
          "<command-name>/sample</command-name>",
          "<bash-input>echo sample</bash-input>",
        ];

        for (const content of texts) {
          expect(await eventsOf(userText({ content }))).toEqual([sampleUser]);
        }
      });
    });

    describe("사람이 치지 않은 글인 경우", () => {
      test("버린다", async () => {
        const lines = [
          userText({ isMeta: true }),
          withKeys(userText(), { isCompactSummary: true }),
          withKeys(userText(), { origin: { kind: "task-notification" } }),
          withKeys(userText(), { origin: { kind: "plugin" } }),
          queuedText("peer"),
          userText({ content: "<task-notification>x</task-notification>" }),
          userText({ content: "<local-command-stdout>x" }),
          userText({ content: "<bash-stdout>x</bash-stdout>" }),
          userText({ content: "<bash-stderr>x</bash-stderr>" }),
        ];

        expect(await readSession(writeLines(lines))).toEqual({
          events: [],
          lastMs: null,
          brokenLines: 0,
        });
      });
    });
  });

  describe("깨진 줄", () => {
    describe("읽을 수 없는 줄과 꼭 있어야 할 값이 없는 줄이 섞인 경우", () => {
      test("나머지를 읽고 건너뛴 수 3을 낸다", async () => {
        const file = writeLines([
          "{not json",
          toolUse({ timestamp: "not a time" }),
          withKeys(toolUse(), {
            message: { content: [{ type: "tool_use", id: "x", name: "Bash" }] },
          }),
          toolUse(),
        ]);
        const session = await readSession(file);

        expect(session?.events).toEqual([sampleCall]);
        expect(session?.brokenLines).toBe(3);
      });
    });

    describe("마지막 줄이 줄바꿈 없이 끊겨 있는 경우", () => {
      test("쓰는 중인 줄로 보고 세지 않는다", async () => {
        const session = await readSession(
          writeText(`${toolUse()}\n{"type":"user","mess`),
        );

        expect(session?.events).toEqual([sampleCall]);
        expect(session?.brokenLines).toBe(0);
      });
    });

    describe("한글이 든 줄 하나가 몇 메가바이트인 경우", () => {
      test("글자가 잘리지 않고 앞뒤 줄도 그대로 읽는다", async () => {
        const long = "가".repeat(1_000_000);
        const file = writeLines([
          toolUse({ call: "앞" }),
          toolUse({ call: long }),
          toolUse({ call: "뒤" }),
        ]);

        const read = await readSession(file);
        const calls = (read?.events ?? []).map((event) =>
          event.kind === "call" ? event.call : "",
        );

        expect(calls.map((call) => call.length)).toEqual([1, 1_000_000, 1]);
        expect(calls[1] === long).toBe(true);
        expect(read?.brokenLines).toBe(0);
      });
    });

    describe("파일이 없는 경우", () => {
      test("행동이 없는 세션과 갈리게 빈 값을 낸다", async () => {
        expect(await readSession(join(root, "nowhere.jsonl"))).toBeNull();
        expect(await readSession(writeText(""))).toEqual({
          events: [],
          lastMs: null,
          brokenLines: 0,
        });
      });
    });
  });

  describe("호출의 원문", () => {
    describe("명령이 글자인 호출과 아닌 호출이 있는 경우", () => {
      test("명령은 그 글자로, 나머지는 입력의 JSON 글자로 낸다", async () => {
        const input = { file_path: "/work/sample.ts", limit: 3 };
        const file = writeLines([
          toolUse(),
          toolUse({ call: "toolu_sample_0002", tool: "Read", input }),
        ]);

        expect(await readCallSource(file, "toolu_sample_0001")).toBe(
          "echo sample",
        );
        expect(await readCallSource(file, "toolu_sample_0002")).toBe(
          JSON.stringify(input),
        );
      });
    });

    describe("그 부른 번호가 없거나 파일이 없는 경우", () => {
      test("빈 값을 낸다", async () => {
        const file = writeLines([toolUse()]);
        const missing = join(root, "nowhere.jsonl");

        expect(await readCallSource(file, "toolu_other")).toBeNull();
        expect(await readCallSource(missing, "toolu_other")).toBeNull();
      });
    });
  });
});
