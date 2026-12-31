import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import {
  appendFileSync,
  chmodSync,
  closeSync,
  constants,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  denyLine,
  hookLine,
  type RecordDirs,
  sampleRecords,
  signalLine,
  stageLine,
  type ToolResult,
  toolResult,
  toolUse,
  userText,
  writeRecords,
} from "../fixtures/records.ts";
import type {
  RuleDetailResponse,
  RulesResponse,
  SceneSourceResponse,
  StatusResponse,
} from "./contract.ts";
import { createPlayback } from "./routes.ts";

const NOW = new Date(2026, 11, 20, 12);

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;

const playbackWith = (tempRoots: string[] = [], ruleLogDir?: string | null) =>
  createPlayback({
    config: {
      ruleLogDir: ruleLogDir === undefined ? dirs.ruleLog : ruleLogDir,
      hookLogDir: dirs.hookLog,
      sessionLogDir: dirs.sessions,
      workLogFile: dirs.workLog,
      harnessDir: null,
      dataDir: join(dir, "data"),
      tempRoots,
    },
    home: join(dir, "home"),
    now: () => NOW,
  });
const handlerWith = (...options: Parameters<typeof playbackWith>) =>
  playbackWith(...options).handle;

const ask = async (
  path: string,
  { handler = handlerWith(), method = "GET" } = {},
) => {
  const response = await handler(
    new Request(`http://127.0.0.1:4310${path}`, { method }),
  );
  if (response === null) throw new Error("앱이 맡지 않은 경로다");

  return { status: response.status, body: await response.json() };
};

const status = async (handler = handlerWith()) =>
  (await ask("/api/status", { handler })).body as StatusResponse;
const rules = async (handler = handlerWith()) =>
  (await ask("/api/rules", { handler })).body as RulesResponse;
const detail = async (path: string, handler = handlerWith()) =>
  (await ask(`/api/rules/${path}`, { handler })).body as RuleDetailResponse;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-routes-"));
  dirs = writeRecords(dir, sampleRecords(NOW, join(dir, "repos")));
  log = spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
  log.mockRestore();
  rmSync(dir, { recursive: true, force: true });
});

describe("상태 경로", () => {
  test("읽은 기록의 상태와 목록에 넣지 않은 훅을 낸다", async () => {
    const body = await status();

    expect(body.folders.map(({ key, state }) => [key, state])).toEqual([
      ["rule-log", "ok"],
      ["hook-log", "ok"],
      ["session-log", "ok"],
      ["data", "ok"],
    ]);
    expect(body).toMatchObject({
      brokenLines: 0,
      unreadKinds: [],
      widerHookLines: 0,
      undividedLines: 0,
      unreadableRepos: [],
      offListHooks: [
        { name: "auto-format", lines: 2, inTable: true },
        { name: "rule-log-judge", lines: 1, inTable: true },
        { name: "rule-log-observe", lines: 2, inTable: true },
        { name: "rule-log-sample", lines: 1, inTable: false },
      ],
      unreadableFiles: [],
      reading: false,
      readAt: NOW.toISOString(),
    });
  });

  describe("깨진 줄과 읽지 않는 종류의 줄과 칸이 더 있는 줄이 섞인 경우", () => {
    test("저마다 따로 센 수를 낸다", async () => {
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        [
          "{ broken",
          signalLine({ at: "관측" }),
          signalLine({ at: "관측" }),
          signalLine({ at: "관측" }),
          JSON.stringify({ ...JSON.parse(denyLine()), later: "x" }),
          "",
        ].join("\n"),
      );
      appendFileSync(
        join(dirs.hookLog, "2026-12.tsv"),
        `broken\n${hookLine({ track: "sample-track", extra: ["later"] })}\n`,
      );
      writeFileSync(dirs.workLog, `broken\n${stageLine()}\n`);

      expect(await status()).toMatchObject({
        brokenLines: 3,
        unreadKinds: [{ kind: "관측", lines: 3 }],
        widerHookLines: 1,
      });
    });
  });

  describe("출처가 없는 옛 줄과 출처가 적힌 줄이 섞인 경우", () => {
    test("출처가 적힌 줄은 훅의 줄과 수에서 빼고 출처마다 센 수를 낸다", async () => {
      const before = await rules();
      const lineFrom = (origin: string, over: Parameters<typeof hookLine>[0]) =>
        hookLine({ word: "blocked", extra: ["call-sample", origin], ...over });
      appendFileSync(
        join(dirs.hookLog, "2026-12.tsv"),
        [
          lineFrom("gate", { hook: "tests-pass" }),
          lineFrom("gate", { hook: "passing-hook" }),
          lineFrom("gate", { hook: "tests-pass", session: "test" }),
          lineFrom("project", { hook: "passing-hook" }),
          lineFrom("brand-new", { hook: "passing-hook" }),
          "",
        ].join("\n"),
      );

      expect((await rules()).rows).toEqual(before.rows);
      expect(await status()).toMatchObject({
        outsideHookLines: { project: 1, gate: 2, other: 1 },
        widerHookLines: 0,
        brokenLines: 0,
      });
    });
  });

  describe("지운 훅의 막음 · 통과 · 거절 줄이 옛 기록에 있는 경우", () => {
    test("목록과 상태에 나오지 않고 다른 수도 그대로다", async () => {
      const before = { rows: (await rules()).rows, status: await status() };
      appendFileSync(
        join(dirs.hookLog, "2026-12.tsv"),
        [
          hookLine({ hook: "whole-read", word: "blocked" }),
          hookLine({ hook: "whole-read", word: "pass" }),
          "",
        ].join("\n"),
      );
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        `${denyLine({ hook: "whole-read", rule: "whole-read", call: "toolu_removed" })}\n`,
      );

      expect((await rules()).rows).toEqual(before.rows);
      expect(await status()).toEqual(before.status);
    });
  });

  describe("규칙 기록 폴더에 읽을 권한이 없는 파일이 있는 경우", () => {
    test("읽히는 파일을 그대로 세고 못 읽은 파일의 수를 낸다", async () => {
      const locked = join(dirs.ruleLog, "2026-11.jsonl");
      writeFileSync(locked, `${denyLine()}\n`);
      chmodSync(locked, 0);

      expect((await status()).unreadableFiles).toEqual([
        { key: "rule-log", files: 1 },
      ]);
      expect((await detail("hook/detail-guard")).row.blocked).toEqual({
        value: 3,
      });
    });
  });

  describe("세션이 일한 레포의 폴더가 지워진 경우", () => {
    test("그 레포의 이름을 내고 판정 줄은 그대로 센다", async () => {
      rmSync(join(dirs.repos, "sample-repo"), { recursive: true });

      expect((await status()).unreadableRepos).toEqual(["sample-repo"]);
      expect((await detail("rule/sample-mixed")).row.judgments).toMatchObject({
        violated: 1,
        kept: 1,
      });
    });
  });

  describe("규칙 기록 폴더를 설정하지 않은 경우", () => {
    test("설정하지 않았다고 내고 훅의 막은 횟수는 기록 없음으로 낸다", async () => {
      const handler = handlerWith([], null);
      const { folders } = await status(handler);
      const { row } = await detail("hook/passing-hook", handler);

      expect(folders[0]).toMatchObject({
        key: "rule-log",
        path: null,
        state: "unset",
      });
      expect(row.blocked).toEqual({ none: "no-record" });
      expect(row.ran).toEqual({ value: 2 });
    });
  });
});

describe("서버를 켠 뒤 미리 읽기", () => {
  test("읽는 동안 상태는 기다리지 않고 읽는 중이라고 내고, 다 읽으면 아니라고 낸다", async () => {
    const pipe = join(
      dirs.sessions,
      "sample-repo",
      "sess-0010",
      "subagents",
      "agent-slow.jsonl",
    );
    Bun.spawnSync(["mkfifo", pipe]);
    const { handle, readAhead } = playbackWith();
    const ahead = readAhead();

    const during = await Promise.race([
      status(handle),
      Bun.sleep(2000).then(() => null),
    ]);
    const writer = openSync(pipe, constants.O_RDWR | constants.O_NONBLOCK);
    await Bun.sleep(50);
    closeSync(writer);
    rmSync(pipe);

    expect(during).toMatchObject({ reading: true, undividedLines: 0 });

    await ahead;

    expect((await status(handle)).reading).toBe(false);
  });

  describe("기록 폴더가 없는 경우", () => {
    test("던지지 않는다", async () => {
      rmSync(dir, { recursive: true, force: true });

      expect(await playbackWith().readAhead()).toBeUndefined();
    });
  });
});

describe("미리 읽기가 실패한 경우", () => {
  describe("설정을 읽다 예외가 난 경우", () => {
    test("던지지 않고 예외의 이름만 적으며, 상태는 읽는 중에 머물지 않는다", async () => {
      const error = spyOn(console, "error").mockImplementation(() => undefined);
      let isBroken = true;
      const { handle, readAhead } = createPlayback({
        config: {
          get ruleLogDir() {
            if (isBroken) throw new TypeError("/home/sample/rule-log");
            return dirs.ruleLog;
          },
          hookLogDir: dirs.hookLog,
          sessionLogDir: dirs.sessions,
          workLogFile: dirs.workLog,
          harnessDir: null,
          dataDir: join(dir, "data"),
          tempRoots: [],
        },
        home: join(dir, "home"),
        now: () => NOW,
      });
      await readAhead();
      isBroken = false;
      const logged = error.mock.calls;
      error.mockRestore();

      expect(logged).toEqual([["TypeError"]]);
      expect((await status(handle)).reading).toBe(false);
    });
  });

  describe("서브에이전트의 파일을 읽을 권한이 없는 경우", () => {
    test("그 장면만 기록 없음으로 낸다", async () => {
      chmodSync(
        join(
          dirs.sessions,
          "sample-repo",
          "sess-0010",
          "subagents",
          "agent-a.jsonl",
        ),
        0,
      );
      const { handle, readAhead } = playbackWith();
      await readAhead();
      const { scenes } = await detail("hook/subagent-guard", handle);
      const nextOf = new Map(scenes.map(({ call, next }) => [call, next]));

      expect((await status(handle)).reading).toBe(false);
      expect(nextOf.get("toolu_sess-0010_a1_1")).toBe("no-record");
      expect(nextOf.get("toolu_sess-0010_1_1")).toBe("success");
    });
  });
});

describe("세션 기록이 자란 경우", () => {
  test("같은 서버의 다음 답에 새 행동이 든다", async () => {
    const { handle } = playbackWith();
    const nextOf = async () =>
      (await detail("hook/subagent-guard", handle)).scenes.find(
        ({ call }) => call === "toolu_sess-0010_a1_1",
      )?.next;
    const agent = join(
      dirs.sessions,
      "sample-repo",
      "sess-0010",
      "subagents",
      "agent-a.jsonl",
    );
    const lines = readFileSync(agent, "utf8").split("\n");
    writeFileSync(agent, `${lines.slice(0, 4).join("\n")}\n`);
    const before = await nextOf();
    appendFileSync(agent, lines.slice(4).join("\n"));

    expect([before, await nextOf()]).toEqual(["none", "failure"]);
  });
});

describe("목록 경로", () => {
  test("훅과 글 규칙을 상태의 차례로 놓고 어느 훅인지 모르는 줄을 맨 아래에 둔다", async () => {
    const { rows, judgments, measured } = await rules();

    expect(rows.map(({ id, status: key }) => [id, key])).toEqual([
      ["detail-guard", "awaiting-judgment"],
      ["bare-guard", "awaiting-judgment"],
      ["repeat-guard", "awaiting-judgment"],
      ["subagent-guard", "awaiting-judgment"],
      ["beside-guard", "awaiting-judgment"],
      ["other-guard", "awaiting-judgment"],
      ["together-guard", "awaiting-judgment"],
      ["passing-hook", "never-hit"],
      ["sample-kept", "never-hit"],
      ["skipping-hook", "nothing-to-see"],
      ["sample-no-record", "no-record"],
      ["sample-mixed", "watching"],
      ["", null],
    ]);
    expect(judgments).toEqual({
      must: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
      recommended: { violated: 0, kept: 1, notApplicable: 0, unknown: 0 },
    });
    expect(measured.readAt).toBe(NOW.toISOString());
    expect(Date.parse(measured.from ?? "")).toBe(
      new Date(2026, 11, 11, 12, 1).getTime(),
    );
    expect(Date.parse(measured.to ?? "")).toBe(
      new Date(2026, 11, 19, 12, 2).getTime(),
    );
  });

  test("글 규칙의 줄에 판정의 수와 위반율을 내고 훅의 줄에는 내지 않는다", async () => {
    const { rows } = await rules();
    const rowOf = (id: string) => rows.find((row) => row.id === id);

    expect(rowOf("sample-mixed")).toMatchObject({
      judgments: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
      violationRate: { part: 1, whole: 2 },
    });
    expect(rowOf("sample-no-record")).toMatchObject({
      judgments: { none: "no-record" },
      violationRate: { none: "no-record" },
    });
    expect(rowOf("detail-guard")).toMatchObject({
      judgments: null,
      violationRate: null,
    });
  });

  describe("세션이 임시 폴더에서 시작한 경우", () => {
    test("거절과 판정을 시험으로 세고 기본 수에 넣지 않는다", async () => {
      const { rows, judgments } = await rules(handlerWith([dir]));
      const rowOf = (id: string) => rows.find((row) => row.id === id);

      expect(rowOf("detail-guard")).toMatchObject({
        blocked: { value: 0 },
        test: { blocked: 3, judged: 0 },
      });
      expect(rowOf("sample-mixed")).toMatchObject({
        test: { blocked: 0, judged: 2 },
      });
      expect(judgments).toEqual({
        must: { none: "no-record" },
        recommended: { none: "no-record" },
      });
    });
  });
});

describe("상세 경로", () => {
  test("훅의 장면과 상세마다의 막은 수를 낸다", async () => {
    const body = await detail("hook/repeat-guard");

    expect(body.row.againInSession).toEqual({ value: 1 });
    expect(body.scenes.map(({ call, next }) => [call, next])).toEqual([
      ["toolu_sess-0001_2_1", "success"],
      ["toolu_sess-0001_1_1", "blocked-again"],
    ]);
    expect(body.patterns).toEqual([{ pattern: "pattern-a", blocked: 2 }]);
    expect(body).toMatchObject({
      byRepo: [{ repo: "sample-repo", blocked: { value: 2 }, judgments: null }],
      row: { judgments: null, violationRate: null },
      violationRateByWork: null,
      pairs: [],
      fixedAt: "unknown",
    });
  });

  describe("거절 줄의 레포 이름이 작업 폴더의 것과 다른 경우", () => {
    test("장면과 레포마다의 수에 같은 이름을 낸다", async () => {
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        `${denyLine({ session: "sess-0001", repo: "other-name", hook: "renamed-guard", rule: "renamed-guard/pattern-a" })}\n`,
      );
      const { scenes, byRepo } = await detail("hook/renamed-guard");

      expect(scenes.map(({ repo }) => repo)).toEqual(["sample-repo"]);
      expect(byRepo.map(({ repo }) => repo)).toEqual(["sample-repo"]);
    });
  });

  test("훅 이름 키가 없는 거절 줄의 상세 없음과 두 상세를 저마다 센다", async () => {
    const { row, patterns } = await detail("hook/detail-guard");

    expect(row.blocked).toEqual({ value: 3 });
    expect(patterns).toEqual([
      { pattern: "", blocked: 1 },
      { pattern: "pattern-a", blocked: 1 },
      { pattern: "pattern-b", blocked: 1 },
    ]);
  });

  test("훅 이름뿐인 규칙 값의 장면은 막은 패턴을 비워 낸다", async () => {
    const { scenes } = await detail("hook/bare-guard");

    expect(
      Object.fromEntries(
        scenes.map(({ ruleValue, pattern }) => [ruleValue, pattern]),
      ),
    ).toEqual({ "bare-guard/pattern-a": "pattern-a", "bare-guard": "" });
  });

  test("다른 훅에 같이 막힌 호출과 성공한 호출을 같이 낸 호출로 센다", async () => {
    const { scenes } = await detail("hook/beside-guard");

    expect(scenes).toHaveLength(1);
    expect(scenes[0]).toMatchObject({
      together: 1,
      alongside: 2,
      next: "failure",
    });
  });

  test("서브에이전트에서 막힌 장면의 다음 행동을 그 서브에이전트의 기록에서 찾고 한 세션으로 센다", async () => {
    const { row, scenes } = await detail("hook/subagent-guard");

    expect(row).toMatchObject({
      blocked: { value: 2 },
      againInSession: { value: 1 },
      sessions: { value: 1 },
    });
    expect(
      scenes
        .map(({ call, together, alongside, next }) => ({
          call,
          together,
          alongside,
          next,
        }))
        .sort((a, b) => ((a.call ?? "") < (b.call ?? "") ? -1 : 1)),
    ).toEqual([
      {
        call: "toolu_sess-0010_1_1",
        together: 1,
        alongside: 0,
        next: "success",
      },
      {
        call: "toolu_sess-0010_a1_1",
        together: 2,
        alongside: 0,
        next: "failure",
      },
      {
        call: "toolu_sess-0010_a1_2",
        together: 2,
        alongside: 0,
        next: "failure",
      },
    ]);
  });

  describe("같이 막힌 호출과 세션 번호가 없는 거절과 시험의 거절이 섞인 경우", () => {
    test("직후 결과마다의 수를 더하면 막은 횟수와 같다", async () => {
      const TEMP_ROOT = "/sample-temp";
      const writeSession = (sessionId: string, lines: string[]) => {
        writeFileSync(
          join(dirs.sessions, "sample-repo", `${sessionId}.jsonl`),
          lines.map((line) => `${line}\n`).join(""),
        );
      };
      const use = (sessionId: string, call: string, message: string) =>
        toolUse({ sessionId, call, message });
      const end = (sessionId: string, call: string, failed: boolean) =>
        toolResult({ sessionId, call, failed });

      writeSession("sess-together", [
        use("sess-together", "together-a", "msg_1"),
        use("sess-together", "together-b", "msg_1"),
        end("sess-together", "together-a", true),
        end("sess-together", "together-b", true),
        use("sess-together", "next", "msg_2"),
        end("sess-together", "next", false),
      ]);
      writeSession("sess-alone", [
        use("sess-alone", "alone", "msg_1"),
        end("sess-alone", "alone", true),
      ]);
      writeSession("sess-trial", [
        toolUse({
          sessionId: "sess-trial",
          call: "trial",
          cwd: `${TEMP_ROOT}/work`,
        }),
        end("sess-trial", "trial", true),
      ]);
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        [
          { session: "sess-together", call: "together-a" },
          { session: "sess-together", call: "together-b" },
          { session: "sess-alone", call: "alone" },
          { session: undefined, call: "no-session" },
          { session: "sess-trial", call: "trial" },
        ]
          .map(
            (over) =>
              `${denyLine({ ...over, hook: "counted-guard", rule: "counted-guard/pattern-a" })}\n`,
          )
          .join(""),
      );

      const { row, nextCounts } = await detail(
        "hook/counted-guard",
        handlerWith([TEMP_ROOT]),
      );

      expect(row).toMatchObject({
        blocked: { value: 3 },
        test: { blocked: 1 },
      });
      expect(nextCounts).toEqual([
        { next: "success", blocked: 1 },
        { next: "none", blocked: 1 },
        { next: "no-record", blocked: 1 },
      ]);
    });
  });

  test("글 규칙의 판정과 위반율을 낸다", async () => {
    expect(await detail("rule/sample-mixed")).toMatchObject({
      scenes: [],
      row: {
        judgments: { violated: 1, kept: 1, notApplicable: 0, unknown: 0 },
        violationRate: { part: 1, whole: 2 },
      },
      violationRateByWork: { part: 1, whole: 1 },
      patterns: null,
      nextCounts: null,
      fixedAt: "unknown",
    });
  });

  test("어느 훅인지 모르는 줄의 장면을 규칙 값과 같이 낸다", async () => {
    const { row, scenes, nextCounts } = await detail("hook-unknown");

    expect(nextCounts).toBeNull();
    expect(row).toMatchObject({ kind: "hook-unknown", blocked: { value: 5 } });
    expect(scenes.map(({ ruleValue }) => ruleValue).sort()).toEqual([
      "lone-pattern-a",
      "lone-pattern-a",
      "lone-pattern-a",
      "lone-pattern-b",
      "lone-pattern-b",
    ]);
  });
});

describe("펼친 장면의 글 경로", () => {
  const SESSION = "sess-text";
  const BLOCKED = "toolu_text_blocked";
  const NEXT = "toolu_text_next";
  const PATH = `/api/scenes/${BLOCKED}/source`;
  const at = (minutesAgo: number) =>
    new Date(NOW.getTime() - minutesAgo * 60_000).toISOString();
  const piece = (text: string) => ({ text, length: text.length, cut: false });

  const callLine = (call: string, command: string, minutesAgo: number) =>
    toolUse({
      sessionId: SESSION,
      message: `msg_${call}`,
      call,
      input: { command },
      timestamp: at(minutesAgo),
    });
  const resultLine = (
    call: string,
    failed: boolean,
    minutesAgo: number,
    content?: ToolResult["content"],
  ) =>
    toolResult({
      sessionId: SESSION,
      call,
      failed,
      content,
      timestamp: at(minutesAgo),
    });

  const blockedCall = (minutesAgo = 60) =>
    callLine(BLOCKED, "echo first", minutesAgo);
  const said = resultLine(BLOCKED, true, 59, "막은 까닭의 글");
  const nextCall = () => callLine(NEXT, "echo second", 58);

  const writeSession = (lines: string[]) => {
    writeFileSync(
      join(dirs.sessions, "sample-repo", `${SESSION}.jsonl`),
      lines.map((line) => `${line}\n`).join(""),
    );
  };
  const writeDenies = (rules: string[]) => {
    appendFileSync(
      join(dirs.ruleLog, "2026-12.jsonl"),
      rules
        .map((rule) => {
          const hook = rule.split("/")[0];

          return `${denyLine({ t: at(60), session: SESSION, call: BLOCKED, rule, hook })}\n`;
        })
        .join(""),
    );
  };
  const sourceOf = async (lines: string[]) => {
    writeSession(lines);

    return (await ask(PATH)).body as SceneSourceResponse;
  };

  beforeEach(() => {
    writeDenies(["text-guard/pattern-a"]);
  });

  test("막힌 명령과 보인 글과 다음에 부른 명령을 낸다", async () => {
    writeSession([
      blockedCall(),
      said,
      nextCall(),
      resultLine(NEXT, false, 57, "다음 결과의 글"),
    ]);

    expect(await ask(PATH)).toEqual({
      status: 200,
      body: {
        call: BLOCKED,
        blocked: {
          tool: "Bash",
          kind: "command",
          command: piece("echo first"),
        },
        said: piece("막은 까닭의 글"),
        next: { tool: "Bash", kind: "command", command: piece("echo second") },
        results: [
          {
            ruleValue: "text-guard/pattern-a",
            next: "success",
            nextPattern: null,
          },
        ],
      },
    });
  });

  test("보인 글이 조각의 목록이면 줄바꿈으로 잇는다", async () => {
    const body = await sourceOf([
      blockedCall(),
      resultLine(BLOCKED, true, 59, [
        { type: "text", text: "앞 조각" },
        { type: "text", text: "뒤 조각" },
      ]),
    ]);

    expect(body.said).toEqual(piece("앞 조각\n뒤 조각"));
  });

  test("서브에이전트에서 막힌 호출은 그 서브에이전트의 다음 행동을 낸다", async () => {
    const { body } = await ask("/api/scenes/toolu_sess-0010_a1_2/source");

    expect(body).toMatchObject({
      blocked: { kind: "command", command: piece("echo sample") },
      next: { kind: "command", command: piece("echo sample") },
      results: [{ next: "failure" }],
    });
  });

  describe("저장하지 말라는 머리말", () => {
    const cacheOf = async (path: string) => {
      const response = await handlerWith()(
        new Request(`http://127.0.0.1:4310${path}`),
      );

      return response?.headers.get("cache-control");
    };

    test("글이 든 응답에만 붙인다", async () => {
      writeSession([blockedCall(), said]);

      expect(await cacheOf(PATH)).toBe("no-store");
      expect(await cacheOf("/api/rules")).toBeNull();
    });
  });

  describe("막힌 결과의 줄이 없는 경우", () => {
    test("보인 글은 없다고 내고 두 행동은 낸다", async () => {
      const body = await sourceOf([blockedCall(), nextCall()]);

      expect(body).toMatchObject({
        blocked: { command: piece("echo first") },
        said: { none: "no-record" },
        next: { command: piece("echo second") },
      });
    });
  });

  describe("막힌 뒤에 한 행동이 없는 경우", () => {
    const cases: {
      when: string;
      lines: string[];
      none: "none" | "user-interrupted" | "running";
    }[] = [
      { when: "세션이 끝났으면", lines: [blockedCall(), said], none: "none" },
      {
        when: "사용자가 먼저 말했으면",
        lines: [
          blockedCall(),
          said,
          userText({ sessionId: SESSION, timestamp: at(58) }),
          nextCall(),
        ],
        none: "user-interrupted",
      },
      {
        when: "마지막 행동 뒤 10분이 안 지났으면",
        lines: [blockedCall(5), resultLine(BLOCKED, true, 4, "막은 까닭의 글")],
        none: "running",
      },
    ];

    for (const { when, lines, none } of cases) {
      test(`${when} 까닭을 ${none}으로 낸다`, async () => {
        expect(await sourceOf(lines)).toMatchObject({
          blocked: { command: piece("echo first") },
          said: piece("막은 까닭의 글"),
          next: { none },
          results: [{ next: none }],
        });
      });
    }
  });

  describe("상세를 부른 뒤 세션에 새 호출과 성공한 결과가 붙은 경우", () => {
    test("다음 행동의 글과 바뀐 직후 결과를 같이 낸다", async () => {
      const handler = handlerWith();
      writeSession([blockedCall(), said]);
      const before = await detail("hook/text-guard", handler);
      writeSession([
        blockedCall(),
        said,
        nextCall(),
        resultLine(NEXT, false, 57),
      ]);

      expect(before.scenes.map(({ next }) => next)).toEqual(["none"]);
      expect((await ask(PATH, { handler })).body).toMatchObject({
        next: { command: piece("echo second") },
        results: [{ next: "success" }],
      });
    });
  });

  describe("한 호출을 규칙 둘이 막은 경우", () => {
    test("직후 결과를 규칙 값마다 낸다", async () => {
      writeDenies(["other-text-guard/pattern-b"]);
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        `${denyLine({ t: at(58), session: SESSION, call: NEXT, rule: "text-guard/pattern-c", hook: "text-guard" })}\n`,
      );
      const body = await sourceOf([
        blockedCall(),
        said,
        nextCall(),
        resultLine(NEXT, true, 57),
      ]);

      expect(body.results).toEqual([
        {
          ruleValue: "text-guard/pattern-a",
          next: "blocked-again",
          nextPattern: "pattern-c",
        },
        {
          ruleValue: "other-text-guard/pattern-b",
          next: "blocked-other",
          nextPattern: null,
        },
      ]);
    });
  });

  test("거절 줄에 없는 부른 번호는 세션 기록에 있어도 404로 답한다", async () => {
    expect(await ask("/api/scenes/toolu_sess-0001_end/source")).toEqual({
      status: 404,
      body: { error: "not-found" },
    });
  });

  test("막힌 호출이 세션 기록에 없으면 읽지 못했다고 답한다", async () => {
    writeSession([nextCall()]);

    expect(await ask(PATH)).toEqual({
      status: 500,
      body: { error: "unreadable" },
    });
  });

  test("앞뒤로 다른 장면을 불러도 서버 로그에 글을 쓰지 않는다", async () => {
    writeSession([blockedCall(), said, nextCall()]);
    await ask(PATH);
    await ask("/api/scenes/toolu_sess-0001_1_1/source");
    await ask(PATH);
    const logged = JSON.stringify(log.mock.calls);

    expect(logged).toContain("/api/scenes/:call/source");
    for (const text of ["echo first", "막은 까닭의 글", "echo second"]) {
      expect(logged).not.toContain(text);
    }
  });
});

describe("경로 가르기", () => {
  test("화면의 경로는 맡지 않는다", async () => {
    const response = await handlerWith()(new Request("http://127.0.0.1:4310/"));

    expect(response).toBeNull();
  });

  const refused: {
    when: string;
    path: string;
    status: number;
    error: string;
  }[] = [
    {
      when: "없는 경로",
      path: "/api/missing",
      status: 404,
      error: "not-found",
    },
    {
      when: "목록에 없는 규칙 id",
      path: "/api/rules/rule/missing",
      status: 404,
      error: "not-found",
    },
    {
      when: "목록에 넣지 않은 훅의 이름",
      path: "/api/rules/hook/auto-format",
      status: 404,
      error: "not-found",
    },
    {
      when: "풀 수 없는 주소 글자",
      path: "/api/rules/hook/%E0%A4%A",
      status: 400,
      error: "bad-request",
    },
  ];

  for (const { when, path, ...expected } of refused) {
    describe(`${when}인 경우`, () => {
      test(`${expected.status}로 답한다`, async () => {
        expect(await ask(path)).toEqual({
          status: expected.status,
          body: { error: expected.error },
        });
      });
    });
  }

  describe("읽는 요청이 아닌 경우", () => {
    test("400으로 답한다", async () => {
      expect(await ask("/api/rules", { method: "POST" })).toEqual({
        status: 400,
        body: { error: "bad-request" },
      });
    });
  });

  test("주소의 글자를 풀어 훅을 찾는다", async () => {
    expect((await detail("hook/repeat%2Dguard")).row.id).toBe("repeat-guard");
  });
});

describe("남기지 않는 것", () => {
  test("서버 로그에 이름과 부른 번호와 명령을 쓰지 않는다", async () => {
    await detail("hook/repeat-guard");
    await ask("/api/scenes/toolu_sess-0001_1_1/source");
    const logged = JSON.stringify(log.mock.calls);

    expect(logged).toContain("/api/rules/hook/:name");
    expect(logged).not.toContain("repeat-guard");
    expect(logged).not.toContain("toolu_");
    expect(logged).not.toContain("echo sample");
  });

  test("자료 폴더 밖에는 어느 파일도 쓰지 않는다", async () => {
    const outside = () =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((name) => name !== "data" && !name.startsWith("data/"))
        .sort();
    const before = outside();
    const { handle, readAhead } = playbackWith();
    await readAhead();
    await status(handle);
    await rules(handle);

    expect(outside()).toEqual(before);
  });
});
