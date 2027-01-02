import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { dayRecords } from "../../fixtures/day-records.ts";
import {
  taskNotice,
  toolResult,
  toolUse,
  userText,
  writeRecords,
} from "../../fixtures/records.ts";
import { readConfig } from "../config.ts";
import { context } from "../test/bdd.ts";
import { openSessionIndex } from "./session-index.ts";
import {
  findSessionFiles,
  findSubagentFiles,
  readFirstFacts,
  readSession,
} from "./session-log.ts";

const INDEX_FILE = "session-index.sqlite";
const FIRST_AT = "2026-12-01T01:00:00.000Z";
const SECOND_AT = "2026-12-01T01:01:00.000Z";
const FIRST_MS = Date.parse(FIRST_AT);
const SECOND_MS = Date.parse(SECOND_AT);

const firstCall = toolUse({ call: "toolu_sample_0001", timestamp: FIRST_AT });
const secondCall = toolUse({ call: "toolu_sample_0002", timestamp: SECOND_AT });

type SessionIndex = Awaited<ReturnType<typeof openSessionIndex>>;

describe("세션 기록의 색인", () => {
  let root: string;
  let dataDir: string;
  let recordsDir: string;
  let opened: SessionIndex[];

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "pb-session-index-"));
    dataDir = join(root, "state", "playback");
    recordsDir = join(root, "sessions");
    opened = [];
  });

  afterEach(() => {
    for (const index of opened) index.close();
    rmSync(root, { recursive: true, force: true });
  });

  const openIn = async (dir: string, repoRoots: string[] = []) => {
    const config = readConfig(
      {
        PLAYBACK_DATA_DIR: dir,
        PLAYBACK_SESSION_LOG_DIR: recordsDir,
        PLAYBACK_OUTSIDE_HOOKS: join(root, "outside-hooks.txt"),
      },
      root,
    );
    const index = await openSessionIndex({ config, repoRoots });
    opened.push(index);

    return index;
  };
  const closeAll = () => {
    for (const index of opened.splice(0)) index.close();
  };
  const reopen = async () => {
    closeAll();

    return openIn(dataDir);
  };
  const fileNamed = (session: string) =>
    join(recordsDir, "sample-project", `${session}.jsonl`);
  const writeSession = (session: string, text: string) => {
    const file = fileNamed(session);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);

    return file;
  };
  const writeLines = (session: string, lines: string[]) =>
    writeSession(session, lines.map((line) => `${line}\n`).join(""));
  const callsOf = (index: SessionIndex, file: string) =>
    index
      .eventsOf(file)
      ?.events.flatMap((event) => (event.kind === "call" ? event.call : []));

  context("맞춘 적이 없는 파일인 경우", () => {
    it("값이 없다", async () => {
      const index = await openIn(dataDir);
      const file = writeLines("sess-0001", [firstCall]);

      expect(index.eventsOf(file)).toBeNull();
      expect(index.factsOf(file)).toBeNull();
      expect(index.fileOf("toolu_sample_0001")).toBeNull();
    });
  });

  context("맡긴 에이전트까지 든 여러 날의 기록인 경우", () => {
    it("파일을 바로 읽은 값과 같고, 다시 켜도 같다", async () => {
      const dirs = writeRecords(
        root,
        dayRecords(new Date(2026, 11, 20, 12), join(root, "repos")),
      );
      const sessions = [...(await findSessionFiles(dirs.sessions)).values()];
      const agents = await Promise.all(sessions.map(findSubagentFiles));
      const files = [...sessions, ...agents.flat()];
      expect(agents.flat().length).toBeGreaterThan(0);
      await (await openIn(dataDir)).refreshAll(files);

      const index = await reopen();
      for (const file of files) {
        expect(index.eventsOf(file)).toEqual(await readSession(file));
        expect(index.factsOf(file)).toEqual(await readFirstFacts(file));
      }
    });
  });

  context("백그라운드로 돌린 셸 행동이 든 기록인 경우", () => {
    it("다시 켜도 백그라운드의 결과와 끝난 때가 남는다", async () => {
      const file = writeLines("sess-0001", [
        firstCall,
        toolResult({ backgroundTaskId: "task-1" }),
        taskNotice(),
      ]);
      await (await openIn(dataDir)).refreshAll([file]);

      const index = await reopen();
      expect(index.eventsOf(file)?.events).toMatchObject([
        { kind: "call" },
        { kind: "result", background: true },
        {
          kind: "background-end",
          call: "toolu_sample_0001",
          atMs: Date.parse("2026-12-01T01:03:00.000Z"),
        },
      ]);
    });
  });

  context("색인을 만든 뒤 세션 기록에 줄이 붙은 경우", () => {
    it("다시 켜면 붙은 줄의 행동이 들고, 색인을 지우고 다시 만든 값과 같다", async () => {
      const file = writeLines("sess-0001", [firstCall]);
      await (await openIn(dataDir)).refreshAll([file]);
      appendFileSync(
        file,
        [
          firstCall,
          secondCall,
          toolResult({ call: "toolu_sample_0002", timestamp: SECOND_AT }),
          userText({ content: "docs/sample-brief.md를 읽는다" }),
          '{"깨진',
          "",
        ].join("\n"),
      );
      const appended = await reopen();
      await appended.refreshAll([file]);
      const grown = [
        appended.eventsOf(file),
        appended.factsOf(file),
        appended.callTimesOf([file]),
      ];

      expect(callsOf(appended, file)).toEqual([
        "toolu_sample_0001",
        "toolu_sample_0002",
      ]);
      expect(appended.eventsOf(file)).toMatchObject({
        brokenLines: 1,
        lastMs: SECOND_MS,
      });
      expect(appended.factsOf(file)?.briefName).toBe("sample-brief.md");

      closeAll();
      rmSync(dataDir, { recursive: true });
      const rebuilt = await openIn(dataDir);
      await rebuilt.refreshAll([file]);
      expect([
        rebuilt.eventsOf(file),
        rebuilt.factsOf(file),
        rebuilt.callTimesOf([file]),
      ]).toEqual(grown);
    });

    it("이미 읽은 앞부분은 다시 읽지 않는다", async () => {
      const farApart = Array.from({ length: 400 }, () =>
        JSON.stringify({ type: "summary", text: "x".repeat(200) }),
      );
      const file = writeLines("sess-0001", [firstCall, ...farApart]);
      const index = await openIn(dataDir);
      await index.refresh([file]);
      writeLines("sess-0001", [
        firstCall.replace("toolu_sample_0001", "toolu_sample_9999"),
        ...farApart,
        secondCall,
      ]);
      await index.refresh([file]);

      expect(callsOf(index, file)).toEqual([
        "toolu_sample_0001",
        "toolu_sample_0002",
      ]);
    });
  });

  context("마지막 줄이 줄바꿈 없이 끝난 경우", () => {
    it("마저 써진 뒤에도 그 줄의 행동은 하나다", async () => {
      for (const written of [secondCall.length, 40]) {
        const file = writeSession(
          `sess-${written}`,
          `${firstCall}\n${secondCall.slice(0, written)}`,
        );
        const index = await openIn(dataDir);
        await index.refresh([file]);
        expect(index.eventsOf(file)).toEqual(await readSession(file));
        expect(index.eventsOf(file)?.brokenLines).toBe(0);

        appendFileSync(file, `${secondCall.slice(written)}\n`);
        await index.refresh([file]);
        expect(callsOf(index, file)).toEqual([
          "toolu_sample_0001",
          "toolu_sample_0002",
        ]);
        expect(index.eventsOf(file)?.brokenLines).toBe(0);
      }
    });
  });

  context("이미 읽은 기록이 다른 글로 바뀐 경우", () => {
    it("앞의 행동을 버리고 처음부터 읽는다", async () => {
      const other = toolUse({ call: "toolu_sample_0003" });
      const changes = [
        `${firstCall}\n`.replace("toolu_sample_0001", "toolu_sample_0003"),
        other,
        `${"x".repeat(firstCall.length + 50)}\n${other}\n`,
      ];
      const readAt = new Date("2026-12-01T02:00:00.000Z");
      const changedAt = new Date("2026-12-01T02:00:05.000Z");
      for (const [order, changed] of changes.entries()) {
        const index = await openIn(dataDir);
        const file = writeLines(`sess-${order}`, [firstCall]);
        utimesSync(file, readAt, readAt);
        await index.refresh([file]);
        writeFileSync(file, changed);
        utimesSync(file, changedAt, changedAt);
        await index.refresh([file]);

        expect(callsOf(index, file)).toEqual(["toolu_sample_0003"]);
      }
    });
  });

  context("크기도 고친 때도 그대로인 경우", () => {
    it("다시 켜도 파일을 읽지 않고 색인의 값을 쓴다", async () => {
      const readAt = new Date("2026-12-01T02:00:00.000Z");
      const file = writeLines("sess-0001", [firstCall]);
      utimesSync(file, readAt, readAt);
      await (await openIn(dataDir)).refresh([file]);
      writeLines("sess-0001", [
        firstCall.replace("toolu_sample_0001", "toolu_sample_0009"),
      ]);
      utimesSync(file, readAt, readAt);
      const after = await reopen();
      await after.refresh([file]);

      expect(callsOf(after, file)).toEqual(["toolu_sample_0001"]);
    });
  });

  describe("다른 파일과 겹친 행동이 든 파일", () => {
    const thirdCall = toolUse({
      call: "toolu_sample_0003",
      timestamp: SECOND_AT,
    });
    const openChain = async () => {
      const files = {
        first: writeLines("sess-0001", [firstCall]),
        second: writeLines("sess-0002", [firstCall, secondCall]),
        third: writeLines("sess-0003", [secondCall]),
        apart: writeLines("sess-0004", [thirdCall]),
      };
      const index = await openIn(dataDir);
      await index.refreshAll(Object.values(files));

      return { index, ...files };
    };

    it("물은 파일 가운데 부른 번호가 바로 겹친 것만 낸다", async () => {
      const { index, first, second, third, apart } = await openChain();

      expect(index.filesSharing([second, third, apart], [first])).toEqual([
        second,
      ]);
      expect(index.filesSharing([third, apart], [first, second])).toEqual([
        third,
      ]);
    });

    it("겹침을 거쳐서만 이어진 파일과 묻지 않은 파일은 내지 않는다", async () => {
      const { index, first, third, apart } = await openChain();

      expect(index.filesSharing([third, apart], [first])).toEqual([]);
      expect(index.filesSharing([], [first])).toEqual([]);
      expect(index.filesSharing([third], [])).toEqual([]);
    });

    context("행동이 아니라 결과만 겹친 경우", () => {
      it("내지 않는다", async () => {
        const called = writeLines("sess-0001", [firstCall]);
        const answered = writeLines("sess-0002", [
          toolResult({ call: "toolu_sample_0001", timestamp: SECOND_AT }),
        ]);
        const index = await openIn(dataDir);
        await index.refreshAll([called, answered]);

        expect(index.filesSharing([answered], [called])).toEqual([]);
      });
    });
  });

  context("색인에 든 기록 파일을 지운 경우", () => {
    it("다시 켜면 그 파일의 행동이 빠진다", async () => {
      const kept = writeLines("sess-0001", [firstCall]);
      const removed = writeLines("sess-0002", [secondCall]);
      await (await openIn(dataDir)).refreshAll([kept, removed]);
      rmSync(removed);
      const index = await reopen();
      await index.refreshAll([kept]);

      expect(index.eventsOf(removed)).toBeNull();
      expect(index.factsOf(removed)).toBeNull();
      expect(index.fileOf("toolu_sample_0002")).toBeNull();
      expect(index.callTimesOf([kept, removed])).toEqual([
        { call: "toolu_sample_0001", atMs: FIRST_MS },
      ]);
    });
  });

  context("읽던 파일을 읽을 수 없게 된 경우", () => {
    it("앞의 값을 버리고, 나머지 파일은 그대로 읽는다", async () => {
      const lost = writeLines("sess-0001", [firstCall]);
      const kept = writeLines("sess-0002", [secondCall]);
      const index = await openIn(dataDir);
      await index.refreshAll([lost, kept]);
      appendFileSync(lost, `${secondCall}\n`);
      chmodSync(lost, 0o000);
      await index.refreshAll([lost, kept]);

      expect(index.eventsOf(lost)).toBeNull();
      expect(index.fileOf("toolu_sample_0001")).toBeNull();
      expect(callsOf(index, kept)).toEqual(["toolu_sample_0002"]);
    });
  });

  context("같은 부른 번호가 두 파일에 있는 경우", () => {
    it("가장 이른 때 하나와 그 파일을 낸다", async () => {
      const later = writeLines("sess-0001", [
        toolUse({ call: "toolu_sample_0001", timestamp: SECOND_AT }),
      ]);
      const earlier = writeLines("sess-0002", [firstCall]);
      const index = await openIn(dataDir);
      await index.refresh([later, earlier]);

      expect(index.callTimesOf([later, earlier])).toEqual([
        { call: "toolu_sample_0001", atMs: FIRST_MS },
      ]);
      expect(index.callTimesOf([later])).toEqual([
        { call: "toolu_sample_0001", atMs: SECOND_MS },
      ]);
      expect(index.fileOf("toolu_sample_0001")).toBe(earlier);
    });
  });

  context("PR을 만든 결과가 든 경우", () => {
    const made = (
      call: string,
      number: number,
      action: "created" | "merged" = "created",
    ) =>
      toolResult({
        call,
        failed: false,
        gitOperation: {
          pr: {
            number,
            action,
            url: `https://github.com/sample/repo/pull/${number}`,
          },
        },
      });

    it("다시 켜도 그 레포와 번호, 그리고 부른 행동의 브랜치를 낸다", async () => {
      const file = writeLines("sess-0001", [
        firstCall,
        made("toolu_sample_0001", 12),
        secondCall,
        made("toolu_sample_0002", 13, "merged"),
      ]);
      await (await openIn(dataDir)).refresh([file]);

      expect((await reopen()).madePrsOf([file])).toEqual([
        {
          call: "toolu_sample_0001",
          branch: "feature/sample",
          pr: "sample/repo#12",
        },
      ]);
    });

    it("넘긴 파일의 것만 낸다", async () => {
      const first = writeLines("sess-0001", [
        firstCall,
        made("toolu_sample_0001", 12),
      ]);
      const second = writeLines("sess-0002", [
        secondCall,
        made("toolu_sample_0002", 13),
      ]);
      const index = await openIn(dataDir);
      await index.refresh([first, second]);

      expect(index.madePrsOf([second]).map(({ pr }) => pr)).toEqual([
        "sample/repo#13",
      ]);
    });

    it("이어 연 세션이 베낀 줄은 한 번만 낸다", async () => {
      const lines = [firstCall, made("toolu_sample_0001", 12)];
      const files = [
        writeLines("sess-0001", lines),
        writeLines("sess-0002", lines),
      ];
      const index = await openIn(dataDir);
      await index.refresh(files);

      expect(index.madePrsOf(files)).toHaveLength(1);
    });
  });

  context("행동이 브랜치 둘과 15분 묶음 여럿에 걸친 경우", () => {
    it("범위 안의 것을 파일 · 브랜치 · 15분마다 세고, 묶음의 마지막 때를 낸다", async () => {
      const callAt = (call: string, time: string, gitBranch?: string) =>
        toolUse({
          call,
          timestamp: `2026-12-01T${time}Z`,
          gitBranch: gitBranch ?? "feature/sample",
        });
      const own = writeLines("sess-0001", [
        callAt("toolu_early", "00:59:59.000"),
        callAt("toolu_1", "01:00:00.000"),
        callAt("toolu_2", "01:14:59.000"),
        callAt("toolu_3", "01:15:00.000"),
        callAt("toolu_4", "01:16:00.000", "feature/other"),
        callAt("toolu_late", "02:00:00.000"),
      ]);
      const helper = writeLines("sess-0001-agent", [
        callAt("toolu_5", "01:20:00.000"),
      ]);
      const index = await openIn(dataDir);
      await index.refresh([own, helper]);
      const at = (time: string) => Date.parse(`2026-12-01T${time}Z`);

      const counts = index
        .callCountsOf([own, helper], {
          fromMs: at("01:00:00.000"),
          toMs: at("02:00:00.000"),
        })
        .sort((a, b) => a.lastMs - b.lastMs);

      expect(counts).toEqual([
        {
          file: own,
          branch: "feature/sample",
          atMs: at("01:00:00.000"),
          lastMs: at("01:14:59.000"),
          calls: 2,
        },
        {
          file: own,
          branch: "feature/sample",
          atMs: at("01:15:00.000"),
          lastMs: at("01:15:00.000"),
          calls: 1,
        },
        {
          file: own,
          branch: "feature/other",
          atMs: at("01:15:00.000"),
          lastMs: at("01:16:00.000"),
          calls: 1,
        },
        {
          file: helper,
          branch: "feature/sample",
          atMs: at("01:15:00.000"),
          lastMs: at("01:20:00.000"),
          calls: 1,
        },
      ]);
    });
  });

  context("이어 연 세션이 앞 세션의 행동을 베껴 가진 경우", () => {
    it("가장 이른 때의 것 하나만 세고, 그때가 범위 앞이면 세지 않는다", async () => {
      const before = writeLines("sess-0001", [firstCall]);
      const resumed = writeLines("sess-0002", [
        toolUse({ call: "toolu_sample_0001", timestamp: SECOND_AT }),
        secondCall,
      ]);
      const index = await openIn(dataDir);
      await index.refresh([before, resumed]);
      const countIn = (fromMs: number) =>
        index
          .callCountsOf([before, resumed], { fromMs, toMs: SECOND_MS + 1 })
          .sort((a, b) => a.lastMs - b.lastMs)
          .map(({ file, calls }) => ({ file, calls }));

      expect(countIn(FIRST_MS)).toEqual([
        { file: before, calls: 1 },
        { file: resumed, calls: 1 },
      ]);
      expect(countIn(SECOND_MS)).toEqual([{ file: resumed, calls: 1 }]);
    });
  });

  context("베낀 행동의 때가 원본과 같은 경우", () => {
    it("색인에 든 차례와 상관없이 경로가 앞인 파일의 것으로 센다", async () => {
      const ahead = writeLines("sess-0001", [firstCall]);
      const behind = writeLines("sess-0002", [firstCall]);
      const countedFiles = async (folder: string, order: string[]) => {
        const index = await openIn(join(dataDir, folder));
        for (const file of order) await index.refresh([file]);

        return index
          .callCountsOf(order, { fromMs: FIRST_MS, toMs: FIRST_MS + 1 })
          .map(({ file, calls }) => ({ file, calls }));
      };

      expect(await countedFiles("forward", [ahead, behind])).toEqual([
        { file: ahead, calls: 1 },
      ]);
      expect(await countedFiles("backward", [behind, ahead])).toEqual([
        { file: ahead, calls: 1 },
      ]);
    });
  });

  context("행동이 없는 파일이 섞인 경우", () => {
    it("행동이 있는 파일의 마지막 때만 낸다", async () => {
      const worked = writeLines("sess-0001", [firstCall, secondCall]);
      const silent = writeLines("sess-0002", [
        userText({ timestamp: SECOND_AT }),
      ]);
      const index = await openIn(dataDir);
      await index.refresh([worked, silent]);

      expect(index.lastCallsOf([worked, silent])).toEqual([
        { file: worked, atMs: SECOND_MS },
      ]);
    });
  });

  context("같은 파일을 한꺼번에 여러 번 맞춘 경우", () => {
    it("행동은 한 번만 든다", async () => {
      const file = writeLines("sess-0001", [firstCall, secondCall]);
      const index = await openIn(dataDir);
      await Promise.all([
        index.refresh([file]),
        index.refreshAll([file]),
        index.refresh([file, file]),
      ]);

      expect(callsOf(index, file)).toEqual([
        "toolu_sample_0001",
        "toolu_sample_0002",
      ]);
    });
  });

  context("전체를 맞추기 앞과 뒤인 경우", () => {
    it("맞추는 동안만 만드는 중이고, 끝나면 읽은 파일의 수와 함께 다 된 것이다", async () => {
      const files = [
        writeLines("sess-0001", [firstCall]),
        writeLines("sess-0002", [secondCall]),
        fileNamed("sess-none"),
      ];
      const index = await openIn(dataDir);
      await index.refresh(files.slice(0, 1));
      expect(index.state()).toEqual({
        state: "ready",
        readFiles: 0,
        totalFiles: 0,
        problem: null,
      });

      const building = index.refreshAll(files);
      expect(index.state()).toMatchObject({
        state: "building",
        totalFiles: files.length,
      });
      await building;
      expect(index.state()).toEqual({
        state: "ready",
        readFiles: files.length,
        totalFiles: files.length,
        problem: null,
      });
    });
  });

  context("다 맞춘 뒤 파일 하나를 더 읽는 경우", () => {
    it("남길 파일은 다시 읽지 않고 두고, 남기지 않을 파일은 빼고, 진행은 새로 읽는 것만 센다", async () => {
      const kept = writeLines("sess-0001", [firstCall]);
      const gone = writeLines("sess-0002", [secondCall]);
      const added = writeLines("sess-0003", [secondCall]);
      const index = await openIn(dataDir);
      await index.refreshAll([kept, gone]);
      appendFileSync(kept, `${secondCall}\n`);

      const building = index.refreshAll([added], [kept, added]);
      expect(index.state()).toMatchObject({
        state: "building",
        readFiles: 0,
        totalFiles: 1,
      });
      await building;

      expect(index.state()).toMatchObject({
        state: "ready",
        readFiles: 1,
        totalFiles: 1,
      });
      expect(callsOf(index, kept)).toEqual(["toolu_sample_0001"]);
      expect(callsOf(index, added)).toEqual(["toolu_sample_0002"]);
      expect(index.eventsOf(gone)).toBeNull();
    });
  });

  context("읽을 것 없이 빼기만 하는 경우", () => {
    it("만드는 중이라고 하지 않고 뺀다", async () => {
      const kept = writeLines("sess-0001", [firstCall]);
      const gone = writeLines("sess-0002", [secondCall]);
      const index = await openIn(dataDir);
      await index.refreshAll([kept, gone]);

      const removing = index.refreshAll([], [kept]);
      expect(index.state().state).toBe("ready");
      await removing;

      expect(callsOf(index, kept)).toEqual(["toolu_sample_0001"]);
      expect(index.eventsOf(gone)).toBeNull();
    });
  });

  context("맡긴 에이전트의 파일이 있는 세션의 파일만 넘긴 경우", () => {
    it("맡긴 에이전트의 파일도 읽고, 남길 세션의 것은 남긴다", async () => {
      const agentOf = (session: string) => {
        const file = join(
          recordsDir,
          "sample-project",
          session,
          "subagents",
          "agent-a.jsonl",
        );
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, `${firstCall}\n`);

        return file;
      };
      const first = writeLines("sess-0001", [firstCall]);
      const second = writeLines("sess-0002", [secondCall]);
      const agents = ["sess-0001", "sess-0002"].map(agentOf);
      const index = await openIn(dataDir);
      await index.refreshAll([first]);
      await index.refreshAll([second], [first, second]);

      expect(agents.map((file) => callsOf(index, file))).toEqual([
        ["toolu_sample_0001"],
        ["toolu_sample_0001"],
      ]);
    });
  });

  context("긴 글이 든 기록으로 색인을 만든 경우", () => {
    it("행동의 이름과 때는 있고 글은 어느 파일에도 없다", async () => {
      const texts = {
        command: `sample-command ${"가".repeat(3000)}`,
        result: `sample-result ${"나".repeat(3000)}`,
        typed: `sample-typed docs/plans/sample-brief.md ${"다".repeat(3000)}`,
        answer: `sample-answer ${"라".repeat(3000)}`,
      };
      const file = writeLines("sess-0001", [
        userText({ content: texts.typed }),
        JSON.stringify({
          type: "assistant",
          timestamp: FIRST_AT,
          message: {
            id: "msg_sample_01",
            content: [{ type: "text", text: texts.answer }],
          },
        }),
        toolUse({ input: { command: texts.command } }),
        toolResult({ content: texts.result }),
        toolUse({
          call: "toolu_sample_0002",
          tool: "Edit",
          input: {
            file_path: "/work/sample-repo/deep/sample-target.ts",
            old_string: texts.command,
          },
        }),
      ]);
      const index = await openIn(dataDir);
      await index.refreshAll([file]);
      const written = () =>
        readdirSync(dataDir)
          .map((name) => readFileSync(join(dataDir, name)).toString("utf8"))
          .join("\n");
      const whileOpen = written();
      closeAll();
      const afterClose = written();

      for (const name of [
        "toolu_sample_0002",
        "Edit",
        "sample-target.ts",
        "sample-brief.md",
      ]) {
        expect(afterClose).toContain(name);
      }
      for (const text of [
        "sample-command",
        "sample-result",
        "sample-typed",
        "sample-answer",
        "docs/plans",
        "deep/sample-target.ts",
      ]) {
        expect(whileOpen).not.toContain(text);
        expect(afterClose).not.toContain(text);
      }
    });
  });

  context("훅에 막힌 결과가 든 경우", () => {
    const PHRASE = "따로 둔 예시";
    const blockedText = (message: string) =>
      `PreToolUse:Bash hook error: [command hook 3]: ${message}`;
    const writePhrases = (text: string) =>
      writeFileSync(join(root, "outside-hooks.txt"), text);
    const blockedByOf = (index: SessionIndex, file: string) =>
      index
        .eventsOf(file)
        ?.events.flatMap((event) =>
          event.kind === "result" ? [event.blockedBy] : [],
        );

    it("막은 훅만 두고, 실패가 아닌 결과에는 값이 없고, 안내 글과 토막은 어느 파일에도 없다", async () => {
      writePhrases(`\n${PHRASE}\n\n`);
      const file = writeLines("sess-0001", [
        toolResult({ content: blockedText("[sample-guard] 막음: 예시 하나") }),
        toolResult({ content: blockedText(`${PHRASE} 안내 글`) }),
        toolResult({ content: blockedText("예시로 둔 안내 글") }),
        toolResult({
          content: [{ type: "text", text: blockedText("[sample-guard] 막음") }],
        }),
        toolResult({ content: "Exit code 1" }),
        toolResult({
          failed: false,
          content: blockedText("[sample-guard] 막음: 예시 둘"),
        }),
      ]);
      const index = await openIn(dataDir);
      await index.refreshAll([file]);

      expect(blockedByOf(index, file)).toEqual([
        { via: "name", hook: "sample-guard" },
        { via: "outside" },
        { via: "unknown" },
        { via: "name", hook: "sample-guard" },
        null,
        null,
      ]);
      closeAll();
      const written = readdirSync(dataDir)
        .map((name) => readFileSync(join(dataDir, name)).toString("utf8"))
        .join("\n");
      for (const text of [PHRASE, "안내 글", "막음", "hook error"]) {
        expect(written).not.toContain(text);
      }
    });

    it("안내 글의 파일을 읽지 못하면 없는 것처럼 열린다", async () => {
      mkdirSync(join(root, "outside-hooks.txt"));
      const file = writeLines("sess-0001", [
        toolResult({ content: blockedText(`${PHRASE} 안내 글`) }),
      ]);
      const index = await openIn(dataDir);
      await index.refreshAll([file]);

      expect(blockedByOf(index, file)).toEqual([{ via: "unknown" }]);
    });

    it("훅 파일의 이름과 어디의 훅인지는 다시 켜도 같고 경로는 두지 않는다", async () => {
      const file = writeLines("sess-0001", [
        toolResult({
          content:
            "PreToolUse:Bash hook error: [/home/user/.claude/hooks/sample-guard.sh]: 예시",
        }),
      ]);
      await (await openIn(dataDir)).refreshAll([file]);
      const index = await reopen();

      expect(blockedByOf(index, file)).toEqual([
        { via: "file", hook: "sample-guard", from: "own" },
      ]);
    });

    it("따로 둔 훅의 안내 글을 고치고 다시 켜면 그대로인 기록도 새 토막으로 가른다", async () => {
      const file = writeLines("sess-0001", [
        toolResult({ content: blockedText(`${PHRASE} 안내 글`) }),
      ]);
      const before = await openIn(dataDir);
      await before.refreshAll([file]);
      expect(blockedByOf(before, file)).toEqual([{ via: "unknown" }]);

      writePhrases(PHRASE);
      const after = await reopen();
      await after.refreshAll([file]);
      expect(blockedByOf(after, file)).toEqual([{ via: "outside" }]);

      rmSync(join(root, "outside-hooks.txt"));
      const removed = await reopen();
      await removed.refreshAll([file]);
      expect(blockedByOf(removed, file)).toEqual([{ via: "unknown" }]);
    });
  });

  context("자료 폴더가 아직 없는 경우", () => {
    it("본인만 읽게 폴더와 파일을 만든다", async () => {
      const file = writeLines("sess-0001", [firstCall]);
      const index = await openIn(dataDir);
      await index.refreshAll([file]);
      const modeOf = (path: string) => statSync(path).mode & 0o777;

      expect(modeOf(dataDir)).toBe(0o700);
      expect(readdirSync(dataDir)).toContain(INDEX_FILE);
      for (const name of readdirSync(dataDir)) {
        expect([name, modeOf(join(dataDir, name))]).toEqual([name, 0o600]);
      }
    });
  });

  context("색인 파일이 깨진 경우", () => {
    it("버리고 다시 만든다", async () => {
      const file = writeLines("sess-0001", [firstCall]);
      await (await openIn(dataDir)).refreshAll([file]);
      closeAll();
      writeFileSync(join(dataDir, INDEX_FILE), "x".repeat(8192));
      const index = await openIn(dataDir);
      await index.refreshAll([file]);

      expect(index.state().problem).toBeNull();
      expect(callsOf(index, file)).toEqual(["toolu_sample_0001"]);
      const again = await reopen();
      expect(callsOf(again, file)).toEqual(["toolu_sample_0001"]);
    });
  });

  context("한 자료 폴더를 두 서버가 연 경우", () => {
    it("둘 다 파일에 두고 같은 값을 낸다", async () => {
      const files = [
        writeLines("sess-0001", [firstCall]),
        writeLines("sess-0002", [secondCall]),
      ];
      const one = await openIn(dataDir);
      const other = await openIn(dataDir);
      await Promise.all([one.refreshAll(files), other.refreshAll(files)]);

      for (const index of [one, other]) {
        expect(index.state().problem).toBeNull();
        expect(index.callTimesOf(files)).toHaveLength(2);
      }
    });
  });

  context("자료 폴더에 색인을 둘 수 없는 경우", () => {
    it("까닭을 주고, 폴더를 만들지 않고, 메모리에서 같은 값을 낸다", async () => {
      const file = writeLines("sess-0001", [firstCall, secondCall]);
      const repo = join(root, "repo");
      const locked = join(root, "locked");
      mkdirSync(repo);
      mkdirSync(locked);
      chmodSync(locked, 0o500);
      for (const { dir, problem } of [
        { dir: join(repo, "data"), problem: "inside-repo" },
        { dir: join(recordsDir, "data"), problem: "inside-records" },
        { dir: join(locked, "data"), problem: "denied" },
      ] as const) {
        const index = await openIn(dir, [repo]);
        await index.refreshAll([file]);

        expect(index.state()).toMatchObject({ state: "ready", problem });
        expect(index.eventsOf(file)).toEqual(await readSession(file));
        expect(existsSync(dir)).toBe(false);
      }
    });
  });
});
