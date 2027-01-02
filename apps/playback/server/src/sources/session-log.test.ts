import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  copiedToolUse,
  taskNotice,
  toolResult,
  toolUse,
  userText,
  writeRecords,
} from "../../fixtures/records.ts";
import { context } from "../test/bdd.ts";
import {
  findSessionFiles,
  findSubagentFiles,
  readDelegatingCall,
  readFirstFacts,
  readSession,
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
  branch: "feature/sample",
  folder: "/work/sample-repo",
  targetName: null,
  tried: [],
} as const;
const sampleResult = {
  kind: "result",
  call: "toolu_sample_0001",
  failed: true,
  userDecided: false,
  blockedBy: null,
  atMs: RESULT_MS,
  recorded: [],
  madePr: null,
  background: false,
} as const;
const sampleUser = {
  kind: "user",
  atMs: USER_MS,
  branch: null,
  folder: "/work/sample-repo",
} as const;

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
    context("프로젝트 폴더가 둘이고 서브에이전트의 기록이 섞인 경우", () => {
      it("세션 번호마다 그 파일의 경로를 내고 서브에이전트의 기록은 뺀다", async () => {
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

    context("폴더가 없는 경우", () => {
      it("예외 없이 빈 표를 낸다", async () => {
        const files = await findSessionFiles(join(root, "nowhere"));

        expect(files.size).toBe(0);
      });
    });
  });

  describe("서브에이전트의 파일 찾기", () => {
    context("기록이 아닌 파일과 하위 폴더가 섞인 경우", () => {
      it("바로 아래의 기록 파일만 이름 차례로 낸다", async () => {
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

    context("서브에이전트가 없는 세션인 경우", () => {
      it("빈 배열을 낸다", async () => {
        expect(await findSubagentFiles(join(root, "sess-0001.jsonl"))).toEqual(
          [],
        );
      });
    });
  });

  describe("세션이 시작한 작업 폴더와 지시문 파일", () => {
    context(
      "작업 폴더가 없는 줄 뒤에 서로 다른 작업 폴더의 줄이 있는 경우",
      () => {
        it("작업 폴더가 있는 첫 줄의 값을 낸다", async () => {
          const file = writeLines([
            userText({ cwd: undefined }),
            "{not json",
            toolUse({ cwd: "/work/first" }),
            toolUse({ cwd: "/work/second" }),
          ]);

          expect((await readFirstFacts(file)).startFolder).toBe("/work/first");
        });
      },
    );

    context("사람이 친 첫 글에 글 파일의 경로가 있는 경우", () => {
      it("처음 나온 경로에서 파일의 이름만 내고 글은 내지 않는다", async () => {
        const file = writeLines([
          toolUse(),
          userText({
            content:
              "/work/docs/brief-sample.md를 읽고 /work/docs/other.md도 본다",
          }),
        ]);

        expect(await readFirstFacts(file)).toEqual({
          startFolder: "/work/sample-repo",
          briefName: "brief-sample.md",
        });
      });
    });

    context(
      "글 파일의 경로가 사람이 친 둘째 글이나 사람이 치지 않은 글에만 있는 경우",
      () => {
        it("지시문 파일의 이름을 비워 낸다", async () => {
          const file = writeLines([
            withKeys(userText({ content: "/work/docs/meta.md" }), {
              isMeta: true,
            }),
            userText({ content: "sample text" }),
            userText({ content: "/work/docs/brief-sample.md" }),
          ]);

          expect((await readFirstFacts(file)).briefName).toBeNull();
        });
      },
    );

    context("작업 폴더가 있는 줄이 없거나 파일이 없는 경우", () => {
      it("빈 값을 낸다", async () => {
        const file = writeLines([userText({ cwd: undefined })]);
        const nothing = { startFolder: null, briefName: null };

        expect(await readFirstFacts(file)).toEqual(nothing);
        expect(await readFirstFacts(join(root, "nowhere.jsonl"))).toEqual(
          nothing,
        );
      });
    });
  });

  describe("행동의 차례", () => {
    context("호출과 결과와 사람이 친 줄이 있는 경우", () => {
      it("파일의 줄 차례로 내고 글은 담지 않는다", async () => {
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

    context("한 메시지의 호출 둘이 두 줄로 나뉘어 적힌 경우", () => {
      it("두 호출이 같은 메시지 번호를 가진다", async () => {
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

    context("같은 호출이 요청 사본 줄이나 되풀이된 줄에 또 실린 경우", () => {
      it("에이전트 줄의 앞의 것 하나만 센다", async () => {
        const file = writeLines([
          copiedToolUse(),
          toolUse(),
          copiedToolUse(),
          toolUse({ timestamp: "2026-12-01T01:00:03.000Z" }),
        ]);

        expect(await readSession(file)).toEqual({
          events: [sampleCall],
          lastMs: CALL_MS,
          brokenLines: 0,
        });
      });
    });

    context("모르는 종류의 줄과 모르는 키가 섞인 경우", () => {
      it("모르는 줄은 버리고 모르는 키는 두고 읽는다", async () => {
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

  describe("행동을 묶을 값과 대상의 이름", () => {
    const eventOf = async (line: string) =>
      (await readSession(writeLines([line])))?.events[0];

    context("브랜치와 작업 폴더가 줄에 있거나 없는 경우", () => {
      it("그 줄의 값을 내고 없으면 빈 값을 낸다", async () => {
        const place = { gitBranch: "feature/a", cwd: "/work/other" };
        const noPlace = { gitBranch: undefined, cwd: undefined };
        const placed = { branch: "feature/a", folder: "/work/other" };
        const notPlaced = { branch: null, folder: null };

        expect(await eventOf(toolUse(place))).toMatchObject(placed);
        expect(await eventOf(toolUse(noPlace))).toMatchObject(notPlaced);
        expect(await eventOf(userText(place))).toMatchObject(placed);
        expect(await eventOf(userText(noPlace))).toMatchObject(notPlaced);
      });
    });

    context("도구에 준 값에 파일의 경로가 있는 경우", () => {
      it("경로는 버리고 파일의 이름만 낸다", async () => {
        const inputs = [
          { file_path: "/work/sample-repo/a.ts" },
          { notebook_path: "/work/sample-repo/b.ipynb" },
          { pattern: "sample", path: "/work/sample-repo/c" },
        ];
        const events = await Promise.all(
          inputs.map(async (input, index) => {
            const file = join(root, `target-${index}.jsonl`);
            writeFileSync(file, `${toolUse({ tool: "Read", input })}\n`);

            return (await readSession(file))?.events[0];
          }),
        );

        expect(
          events.map((event) => event?.kind === "call" && event.targetName),
        ).toEqual(["a.ts", "b.ipynb", "c"]);
      });
    });

    context("셸 명령에 파일의 경로가 든 경우", () => {
      it("대상의 이름을 빈 값으로 두고 명령을 담지 않는다", async () => {
        const event = await eventOf(
          toolUse({ tool: "Bash", input: { command: "cat /work/a.ts" } }),
        );

        expect(event).toEqual(sampleCall);
      });
    });
  });

  describe("행동으로 만든 것", () => {
    context("커밋과 PR의 명령을 부른 경우", () => {
      it("명령이 만들려는 것의 종류만 내고 명령은 담지 않는다", async () => {
        const file = writeLines([
          toolUse({ input: { command: "git commit -m sample-words" } }),
          toolUse({
            call: "toolu_sample_0002",
            input: { command: "gh pr merge 7" },
          }),
        ]);
        const session = await readSession(file);

        expect(session?.events).toMatchObject([
          { tried: ["commit"] },
          { tried: ["merge"] },
        ]);
        expect(JSON.stringify(session)).not.toContain("sample-words");
      });
    });

    context("셸이 아닌 도구에 준 글에 그 명령이 든 경우", () => {
      it("만들려는 것으로 보지 않는다", async () => {
        const file = writeLines([
          toolUse({
            tool: "Write",
            input: { file_path: "/work/a.md", content: "git commit" },
          }),
        ]);

        expect((await readSession(file))?.events).toMatchObject([
          { tried: [] },
        ]);
      });
    });

    context("결과에 만든 것이 적힌 경우", () => {
      it("그 종류를 낸다", async () => {
        const pr = (action: string) => ({
          pr: { action, number: 7, url: "https://example.com/pr/7" },
        });
        const recorded = async (gitOperation: unknown) =>
          (
            await readSession(
              writeLines([
                withKeys(toolResult(), { toolUseResult: { gitOperation } }),
              ]),
            )
          )?.events;

        for (const [gitOperation, expected] of [
          [{ commit: { kind: "committed", sha: "0000000" } }, ["commit"]],
          [pr("created"), ["pr"]],
          [pr("merged"), ["merge"]],
          [pr("closed"), []],
          [undefined, []],
        ] as const) {
          expect(await recorded(gitOperation)).toMatchObject([
            { recorded: [...expected] },
          ]);
        }
      });
    });

    context("결과에 PR의 번호와 주소가 적힌 경우", () => {
      const url = "https://github.com/Sample/Repo/pull/12";

      it.each([
        ["만든 PR", { action: "created", number: 12, url }, "sample/repo#12"],
        ["합친 PR", { action: "merged", number: 12, url }, null],
        ["번호가 0", { action: "created", number: 0, url }, null],
        ["번호가 정수가 아님", { action: "created", number: 1.5, url }, null],
        ["번호가 글자", { action: "created", number: "12", url }, null],
        ["번호가 없음", { action: "created", url }, null],
        ["주소가 없음", { action: "created", number: 12 }, null],
        [
          "GitHub의 주소가 아님",
          { action: "created", number: 12, url: "https://example.com/pull/12" },
          null,
        ],
      ])("만든 PR의 레포와 번호만 낸다: %s", async (_name, pr, madePr) => {
        const file = writeLines([
          withKeys(toolResult(), { toolUseResult: { gitOperation: { pr } } }),
        ]);

        expect((await readSession(file))?.events).toMatchObject([{ madePr }]);
      });
    });
  });

  describe("백그라운드로 돌린 셸 행동", () => {
    context("결과에 백그라운드 작업의 번호가 있는 경우", () => {
      it("그 결과를 백그라운드로 낸다", async () => {
        const file = writeLines([toolResult({ backgroundTaskId: "task-1" })]);

        expect((await readSession(file))?.events).toEqual([
          { ...sampleResult, background: true },
        ]);
      });
    });

    context("끝났다는 알림의 줄이 있는 경우", () => {
      it("부른 번호와 끝난 때만 내고, 마지막 행동의 때는 바꾸지 않는다", async () => {
        const file = writeLines([toolResult(), taskNotice()]);

        expect(await readSession(file)).toEqual({
          events: [
            sampleResult,
            {
              kind: "background-end",
              call: "toolu_sample_0001",
              atMs: Date.parse("2026-12-01T01:03:00.000Z"),
            },
          ],
          lastMs: RESULT_MS,
          brokenLines: 0,
        });
      });
    });

    context("부른 번호가 없는 알림이거나 알림이 아닌 줄인 경우", () => {
      it("버리고 깨진 줄로 세지 않는다", async () => {
        const lines = [
          taskNotice({ call: null }),
          withKeys(taskNotice(), { operation: "remove" }),
          withKeys(taskNotice(), {
            content: "see <tool-use-id>toolu_sample_0001</tool-use-id>",
          }),
          withKeys(taskNotice(), { content: undefined }),
        ];

        expect(await readSession(writeLines(lines))).toEqual({
          events: [],
          lastMs: null,
          brokenLines: 0,
        });
      });
    });
  });

  describe("사용자가 정한 행동", () => {
    const userDecided = async (permissionDecision: unknown) => {
      const file = writeLines([withKeys(toolResult(), { permissionDecision })]);
      const event = (await readSession(file))?.events[0];

      return event?.kind === "result" && event.userDecided;
    };

    context("사용자가 허락하거나 거절한 결과인 경우", () => {
      it("사용자가 정했다고 낸다", async () => {
        for (const permissionDecision of [
          { decision: "accept", source: "user_temporary" },
          { decision: "accept", source: "user_permanent" },
          { decision: "reject", source: "user_reject" },
        ]) {
          expect(await userDecided(permissionDecision)).toBe(true);
        }
      });
    });

    context("설정이나 훅이 정했거나 정한 곳을 읽을 수 없는 결과인 경우", () => {
      it("사용자가 정하지 않았다고 낸다", async () => {
        for (const permissionDecision of [
          { decision: "accept", source: "config" },
          { decision: "reject", source: "hook" },
          { decision: "accept" },
          { decision: "accept", source: 1 },
          "user_temporary",
          null,
        ]) {
          expect(await userDecided(permissionDecision)).toBe(false);
        }
      });
    });
  });

  describe("맡긴 에이전트를 부른 번호", () => {
    const writeAgent = (meta?: string) => {
      const file = join(root, "subagents", "agent-sample.jsonl");
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, "");
      if (meta !== undefined) {
        writeFileSync(join(dirname(file), "agent-sample.meta.json"), meta);
      }

      return file;
    };

    context("정보 파일에 부른 번호가 있는 경우", () => {
      it("그 번호를 낸다", async () => {
        const file = writeAgent(
          JSON.stringify({
            agentType: "sample",
            description: "sample",
            toolUseId: "toolu_sample_0002",
          }),
        );

        expect(await readDelegatingCall(file)).toBe("toolu_sample_0002");
      });
    });

    context("정보 파일이 없거나 깨졌거나 번호가 없는 경우", () => {
      it("빈 값을 낸다", async () => {
        expect(await readDelegatingCall(writeAgent())).toBeNull();
        expect(await readDelegatingCall(writeAgent("{not json"))).toBeNull();
        expect(await readDelegatingCall(writeAgent("{}"))).toBeNull();
      });
    });
  });

  describe("사람이 친 줄", () => {
    const eventsOf = async (line: string) =>
      (await readSession(writeLines([line])))?.events;

    context("사람이 쳤다는 표시가 있거나 표시가 없는 옛 글인 경우", () => {
      it("사람이 친 줄로 읽는다", async () => {
        const byHuman = withKeys(userText(), { origin: { kind: "human" } });

        expect(await eventsOf(byHuman)).toEqual([sampleUser]);
        expect(await eventsOf(userText({ content: "sample text" }))).toEqual([
          sampleUser,
        ]);
      });
    });

    context("에이전트가 일하는 동안 사람이 친 글인 경우", () => {
      it("사람이 친 줄로 읽는다", async () => {
        expect(await eventsOf(queuedText("human"))).toEqual([sampleUser]);
      });
    });

    context("사람이 일을 끊은 표시이거나 사람이 친 명령인 경우", () => {
      it("사람이 친 줄로 읽는다", async () => {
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

    context("사람이 치지 않은 글인 경우", () => {
      it("버린다", async () => {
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
    context("읽을 수 없는 줄과 꼭 있어야 할 값이 없는 줄이 섞인 경우", () => {
      it("나머지를 읽고 건너뛴 수 3을 낸다", async () => {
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

    context("마지막 줄이 줄바꿈 없이 끊겨 있는 경우", () => {
      it("쓰는 중인 줄로 보고 세지 않는다", async () => {
        const session = await readSession(
          writeText(`${toolUse()}\n{"type":"user","mess`),
        );

        expect(session?.events).toEqual([sampleCall]);
        expect(session?.brokenLines).toBe(0);
      });
    });

    context("한글이 든 줄 하나가 몇 메가바이트인 경우", () => {
      it("글자가 잘리지 않고 앞뒤 줄도 그대로 읽는다", async () => {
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

    context("파일이 없는 경우", () => {
      it("행동이 없는 세션과 갈리게 빈 값을 낸다", async () => {
        expect(await readSession(join(root, "nowhere.jsonl"))).toBeNull();
        expect(await readSession(writeText(""))).toEqual({
          events: [],
          lastMs: null,
          brokenLines: 0,
        });
      });
    });
  });
});
