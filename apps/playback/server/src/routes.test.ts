import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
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
import { context } from "./test/bdd.ts";
import { createPlaybackWithAll, settlePlaybacks } from "./test/playback.ts";

const NOW = new Date(2026, 11, 20, 12);

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;

const settingsWith = (
  tempRoots: string[] = [],
  ruleLogDir?: string | null,
) => ({
  config: {
    ruleLogDir: ruleLogDir === undefined ? dirs.ruleLog : ruleLogDir,
    hookLogDir: dirs.hookLog,
    sessionLogDir: dirs.sessions,
    workLogFile: dirs.workLog,
    outsideHooksFile: join(dir, "outside-hooks.txt"),
    harnessDir: null,
    dataDir: join(dir, "data"),
    tempRoots,
  },
  home: join(dir, "home"),
  now: () => NOW,
});
const playbackWith = (...options: Parameters<typeof settingsWith>) =>
  createPlaybackWithAll(settingsWith(...options));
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

afterEach(async () => {
  await settlePlaybacks();
  log.mockRestore();
  rmSync(dir, { recursive: true, force: true });
});

describe("상태 경로", () => {
  it("폴더와 읽기와 판과 색인의 상태와 추가한 목록 파일의 자리만 낸다", async () => {
    const { folders, ...rest } = await status();

    expect(folders.map(({ key, state }) => [key, state])).toEqual([
      ["rule-log", "ok"],
      ["hook-log", "ok"],
      ["session-log", "ok"],
      ["data", "ok"],
    ]);
    expect(rest).toMatchObject({ reading: false, readAt: NOW.toISOString() });
    expect(Object.keys(rest).sort()).toEqual([
      "index",
      "projectListFile",
      "readAt",
      "reading",
      "records",
    ]);
  });

  context("기록 파일을 끝까지 읽을 수 없는 경우", () => {
    it("파일의 내용을 기다리지 않고 답한다", async () => {
      const pipes = [
        join(dirs.ruleLog, "2026-11.jsonl"),
        join(dirs.hookLog, "2026-11.tsv"),
      ];
      Bun.spawnSync(["mkfifo", ...pipes]);

      const answered = await Promise.race([
        status(createPlayback(settingsWith()).handle),
        Bun.sleep(2000).then(() => null),
      ]);
      const writers = pipes.map((pipe) =>
        openSync(pipe, constants.O_RDWR | constants.O_NONBLOCK),
      );
      await Bun.sleep(50);
      writers.forEach((writer) => {
        closeSync(writer);
      });

      expect(answered?.folders.map(({ state }) => state)).toEqual([
        "ok",
        "ok",
        "ok",
        "ok",
      ]);
    });
  });

  context("출처가 없는 옛 줄과 출처가 적힌 줄이 섞인 경우", () => {
    it("출처가 적힌 줄은 훅의 줄과 수에서 뺀다", async () => {
      const { handle, readAhead } = playbackWith();
      await readAhead();
      const before = await rules(handle);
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

      const after = await rules(handle);
      expect(after.rows).toEqual(before.rows);
      expect(after.offListHooks).toEqual(before.offListHooks);
    });
  });

  context("지운 훅의 막음 · 통과 · 거절 줄이 옛 기록에 있는 경우", () => {
    it("목록의 줄과 목록에 넣지 않은 훅에 나오지 않는다", async () => {
      const { handle, readAhead } = playbackWith();
      await readAhead();
      const before = await rules(handle);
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

      const after = await rules(handle);
      expect(after.rows).toEqual(before.rows);
      expect(after.offListHooks).toEqual(before.offListHooks);
    });
  });

  context("규칙 기록 폴더에 읽을 권한이 없는 파일이 있는 경우", () => {
    it("읽히는 파일을 그대로 센다", async () => {
      const locked = join(dirs.ruleLog, "2026-11.jsonl");
      writeFileSync(locked, `${denyLine()}\n`);
      chmodSync(locked, 0);

      expect((await detail("hook/detail-guard")).row.blocked).toEqual({
        value: 3,
      });
    });
  });

  context("세션이 일한 레포의 폴더가 지워진 경우", () => {
    it("그 세션의 위반을 세지 않는다", async () => {
      rmSync(join(dirs.repos, "sample-repo"), { recursive: true });
      const { rows, noProjectViolations } = await rules();

      expect(noProjectViolations).toBe(0);
      expect(
        rows.filter(
          ({ judgments }) =>
            judgments && "violated" in judgments && judgments.violated > 0,
        ),
      ).toEqual([]);
    });
  });

  context("규칙 기록 폴더를 설정하지 않은 경우", () => {
    it("설정하지 않았다고 내고 훅의 막은 횟수는 기록 없음으로 낸다", async () => {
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

describe("목록에 넣지 않은 훅", () => {
  const OFF_LIST: RulesResponse["offListHooks"] = [
    { name: "auto-format", lines: 2, inTable: true },
    { name: "rule-log-judge", lines: 1, inTable: true },
    { name: "rule-log-observe", lines: 2, inTable: true },
    { name: "rule-log-sample", lines: 1, inTable: false },
  ];

  it("규칙 목록의 답에 이름과 줄 수를 낸다", async () => {
    expect((await rules()).offListHooks).toEqual(OFF_LIST);
  });

  context("프로젝트와 줄이 없는 기간을 고른 경우", () => {
    it("모든 기록에서 센 수를 그대로 낸다", async () => {
      const { body } = await ask(
        "/api/rules?project=sample-repo&days=1&lastDay=2026-01-01",
      );

      expect((body as RulesResponse).offListHooks).toEqual(OFF_LIST);
    });
  });
});

describe("서버를 켠 뒤 미리 읽기", () => {
  context("다 읽기 전에 상태를 물은 경우", () => {
    it("기다리지 않고 읽는 중이라고 내고, 다 읽은 뒤에는 아니라고 낸다", async () => {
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

      expect(during).toMatchObject({ reading: true });

      await ahead;

      expect((await status(handle)).reading).toBe(false);
    });
  });

  context("기록 폴더가 없는 경우", () => {
    it("던지지 않는다", async () => {
      rmSync(dir, { recursive: true, force: true });

      expect(await playbackWith().readAhead()).toBeUndefined();
    });
  });
});

describe("미리 읽은 기록", () => {
  context("미리 읽기가 실패한 경우", () => {
    context("설정을 읽다 예외가 난 경우", () => {
      it("던지지 않고 예외의 이름만 적으며, 상태는 읽는 중에 머물지 않는다", async () => {
        const error = spyOn(console, "error").mockImplementation(
          () => undefined,
        );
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
            outsideHooksFile: join(dir, "outside-hooks.txt"),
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

    context("서브에이전트의 파일을 읽을 권한이 없는 경우", () => {
      it("그 장면만 기록 없음으로 낸다", async () => {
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

  context("세션 기록이 자란 경우", () => {
    it("같은 서버의 다음 답에 새 행동이 든다", async () => {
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
      lines
        .map((line) => {
          const cwd = join(dirs.repos, "sample-repo");

          return `${JSON.stringify({ ...JSON.parse(line), cwd })}\n`;
        })
        .join(""),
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

  it("막힌 명령과 보인 글과 다음에 부른 명령을 낸다", async () => {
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
        description: null,
        speech: null,
      },
    });
  });

  context("보인 글이 조각의 목록인 경우", () => {
    it("줄바꿈으로 잇는다", async () => {
      const body = await sourceOf([
        blockedCall(),
        resultLine(BLOCKED, true, 59, [
          { type: "text", text: "앞 조각" },
          { type: "text", text: "뒤 조각" },
        ]),
      ]);

      expect(body.said).toEqual(piece("앞 조각\n뒤 조각"));
    });
  });

  it("서브에이전트에서 막힌 호출은 그 서브에이전트의 다음 행동을 낸다", async () => {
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

    it("글이 든 응답에만 붙인다", async () => {
      writeSession([blockedCall(), said]);

      expect(await cacheOf(PATH)).toBe("no-store");
      expect(await cacheOf("/api/rules")).toBeNull();
    });
  });

  context("막힌 결과의 줄이 없는 경우", () => {
    it("보인 글은 없다고 내고 두 행동은 낸다", async () => {
      const body = await sourceOf([blockedCall(), nextCall()]);

      expect(body).toMatchObject({
        blocked: { command: piece("echo first") },
        said: { none: "no-record" },
        next: { command: piece("echo second") },
      });
    });
  });

  context("막힌 뒤에 한 행동이 없는 경우", () => {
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
      it(`${when} 까닭을 ${none}으로 낸다`, async () => {
        expect(await sourceOf(lines)).toMatchObject({
          blocked: { command: piece("echo first") },
          said: piece("막은 까닭의 글"),
          next: { none },
          results: [{ next: none }],
        });
      });
    }
  });

  context("상세를 부른 뒤 세션에 새 호출과 성공한 결과가 붙은 경우", () => {
    it("다음 행동의 글과 바뀐 직후 결과를 같이 낸다", async () => {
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

  context("한 호출을 규칙 둘이 막은 경우", () => {
    it("직후 결과를 규칙 값마다 낸다", async () => {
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

  context("부른 번호가 세션 기록에만 있고 거절 줄에 없는 경우", () => {
    it("404로 답한다", async () => {
      expect(await ask("/api/scenes/toolu_sess-0001_end/source")).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
    });
  });

  context("막힌 호출이 세션 기록에 없는 경우", () => {
    it("읽지 못했다고 답한다", async () => {
      writeSession([nextCall()]);

      expect(await ask(PATH)).toEqual({
        status: 500,
        body: { error: "unreadable" },
      });
    });
  });

  context("앞뒤로 다른 장면을 부른 경우", () => {
    it("서버 로그에 글을 쓰지 않는다", async () => {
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
});

describe("경로 가르기", () => {
  it("화면의 경로는 맡지 않는다", async () => {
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
    {
      when: "기간의 마지막 날이 없는 목록",
      path: "/api/rules?days=7",
      status: 400,
      error: "bad-request",
    },
    {
      when: "기간의 길이가 없는 목록",
      path: "/api/rules?lastDay=2026-12-20",
      status: 400,
      error: "bad-request",
    },
    {
      when: "모르는 길이의 기간",
      path: "/api/rules?days=8&lastDay=2026-12-20",
      status: 400,
      error: "bad-request",
    },
    {
      when: "없는 날을 끝으로 둔 훅의 상세",
      path: "/api/rules/hook/repeat-guard?days=7&lastDay=2026-02-30",
      status: 400,
      error: "bad-request",
    },
  ];

  for (const { when, path, ...expected } of refused) {
    context(`${when}인 경우`, () => {
      it(`${expected.status}로 답한다`, async () => {
        expect(await ask(path)).toEqual({
          status: expected.status,
          body: { error: expected.error },
        });
      });
    });
  }

  context("읽는 요청이 아닌 경우", () => {
    it("400으로 답한다", async () => {
      expect(await ask("/api/rules", { method: "POST" })).toEqual({
        status: 400,
        body: { error: "bad-request" },
      });
    });
  });

  it("주소의 글자를 풀어 훅을 찾는다", async () => {
    expect((await detail("hook/repeat%2Dguard")).row.id).toBe("repeat-guard");
  });
});

describe("남기지 않는 것", () => {
  it("서버 로그에 이름과 부른 번호와 명령을 쓰지 않는다", async () => {
    await detail("hook/repeat-guard");
    await ask("/api/scenes/toolu_sess-0001_1_1/source");
    const logged = JSON.stringify(log.mock.calls);

    expect(logged).toContain("/api/rules/hook/:name");
    expect(logged).not.toContain("repeat-guard");
    expect(logged).not.toContain("toolu_");
    expect(logged).not.toContain("echo sample");
  });

  it("자료 폴더 밖에는 어느 파일도 쓰지 않는다", async () => {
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
