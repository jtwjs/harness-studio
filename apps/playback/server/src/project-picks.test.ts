import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer } from "@harness-studio/core";
import { type RecordDirs, toolUse, writeRecords } from "../fixtures/records.ts";
import type {
  ChangeAddedResponse,
  FoundProjectsResponse,
  ProjectsResponse,
  StatusResponse,
} from "./contract.ts";
import { createPlayback } from "./routes.ts";
import * as sessionLog from "./sources/session-log.ts";
import { projectListFileOf } from "./sources/project-list.ts";
import { context } from "./test/bdd.ts";
import { holdIndexing } from "./test/playback.ts";

const NOW = new Date(2026, 11, 20, 12);
const SHOP = "sample-shop";
const NOTES = "sample-notes";

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;
let opened: ReturnType<typeof createPlayback>[];

type Settings = { dataDir?: string };

const home = () => join(dir, "home");
const cloneOf = (name: string) => join(home(), "work", name);
const sessionFile = (folder: string, session: string) =>
  join(dirs.sessions, folder, `${session}.jsonl`);
const changedOn = (file: string, day: number) => {
  const at = new Date(2026, 11, day, 9);
  utimesSync(file, at, at);
};

/** 부를 때마다 서버를 새로 켠 것과 같다. */
const playbackWith = ({ dataDir = join(dir, "data") }: Settings = {}) => {
  const playback = createPlayback({
    config: {
      ruleLogDir: dirs.ruleLog,
      hookLogDir: dirs.hookLog,
      sessionLogDir: dirs.sessions,
      workLogFile: dirs.workLog,
      outsideHooksFile: join(dir, "outside-hooks.txt"),
      harnessDir: null,
      dataDir,
      tempRoots: [],
    },
    home: home(),
    now: () => NOW,
  });
  opened.push(playback);

  return playback.handle;
};
type Handle = ReturnType<typeof playbackWith>;

const answerOf = async (handle: Handle, path: string, init?: RequestInit) => {
  const response = await handle(
    new Request(`http://127.0.0.1:4310${path}`, init),
  );
  if (response === null) throw new Error("앱이 맡지 않은 경로다");

  return { status: response.status, body: await response.json() };
};
const post = (body: string, type = "application/json"): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": type },
  body,
});
const change = (
  handle: Handle,
  { add = [], remove = [] }: { add?: string[]; remove?: string[] },
) =>
  answerOf(
    handle,
    "/api/projects/added",
    post(JSON.stringify({ add, remove })),
  );
const foundBy = async (handle: Handle) =>
  (await answerOf(handle, "/api/projects/found")).body as FoundProjectsResponse;
const addedBy = async (handle: Handle) =>
  (
    (await answerOf(handle, "/api/projects")).body as ProjectsResponse
  ).projects.map(({ key }) => key);
const colorsBy = async (handle: Handle) =>
  Object.fromEntries(
    (
      (await answerOf(handle, "/api/projects")).body as ProjectsResponse
    ).projects.map(({ key, colorIndex }) => [key, colorIndex]),
  );
const listFile = (dataDir = join(dir, "data")) => projectListFileOf(dataDir);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-picks-"));
  opened = [];
  const sessionIn = (project: string, session: string, cwd: string) => ({
    project,
    session,
    lines: [toolUse({ sessionId: session, cwd, call: `toolu_${session}` })],
  });
  for (const name of [SHOP, NOTES]) {
    mkdirSync(join(cloneOf(name), ".git"), { recursive: true });
  }
  dirs = writeRecords(dir, {
    ruleLog: [],
    hookLog: [],
    repos: [],
    sessions: [
      sessionIn(SHOP, "shop-0001", cloneOf(SHOP)),
      sessionIn(SHOP, "shop-0002", cloneOf(SHOP)),
      sessionIn(NOTES, "notes-0001", cloneOf(NOTES)),
      sessionIn("gone", "gone-0001", join(dir, "gone", "nowhere")),
    ],
  });
  changedOn(sessionFile(SHOP, "shop-0001"), 11);
  changedOn(sessionFile(SHOP, "shop-0002"), 12);
  changedOn(sessionFile(NOTES, "notes-0001"), 15);
  log = spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(async () => {
  await Promise.all(opened.map(({ readAhead }) => readAhead()));
  log.mockRestore();
  rmSync(dir, { recursive: true, force: true });
});

describe("고르는 창의 답", () => {
  it("찾은 것을 모두 내고, 모르는 세션은 수만 낸다", async () => {
    const handle = playbackWith();
    await change(handle, { add: [SHOP] });

    const { projects, unknownSessions } = await foundBy(handle);

    expect(projects).toEqual([
      {
        key: NOTES,
        name: NOTES,
        short: "SN",
        folder: `~/work/${NOTES}`,
        lastDay: "2026-12-15",
        sessions: 1,
        isAdded: false,
      },
      {
        key: SHOP,
        name: SHOP,
        short: "SS",
        folder: `~/work/${SHOP}`,
        lastDay: "2026-12-12",
        sessions: 2,
        isAdded: true,
      },
    ]);
    expect(unknownSessions).toBe(1);
  });

  context("맡긴 에이전트의 파일을 더 늦게 고친 경우", () => {
    it("그 날을 마지막 날로 내고 세션의 수에는 넣지 않는다", async () => {
      const agents = join(dirs.sessions, NOTES, "notes-0001", "subagents");
      mkdirSync(agents, { recursive: true });
      const agent = join(agents, "agent-a.jsonl");
      writeFileSync(agent, `${toolUse({ sessionId: "notes-0001" })}\n`);
      changedOn(agent, 18);

      const { projects } = await foundBy(playbackWith());

      expect(projects.find(({ key }) => key === NOTES)).toMatchObject({
        lastDay: "2026-12-18",
        sessions: 1,
      });
    });
  });

  context("추가한 프로젝트의 기록이 없어진 경우", () => {
    it("목록에 남기고 마지막 날을 비운다", async () => {
      await change(playbackWith(), { add: [NOTES] });
      rmSync(join(dirs.sessions, NOTES), { recursive: true });

      const { projects } = await foundBy(playbackWith());

      expect(projects.find(({ key }) => key === NOTES)).toMatchObject({
        lastDay: null,
        sessions: 0,
        isAdded: true,
      });
    });
  });
});

describe("추가하고 빼는 요청", () => {
  it("바꾼 뒤에 추가되어 있는 것을 답하고, 서버를 다시 켜도 그대로다", async () => {
    const handle = playbackWith();
    const both = await change(handle, { add: [SHOP, NOTES] });
    const left = await change(handle, { add: [], remove: [SHOP] });

    expect(both.status).toBe(200);
    expect((both.body as ChangeAddedResponse).added.toSorted()).toEqual([
      NOTES,
      SHOP,
    ]);
    expect(left).toEqual({ status: 200, body: { added: [NOTES] } });
    expect(await addedBy(playbackWith())).toEqual([NOTES]);
  });

  it("서버 로그에 경로와 프로젝트의 이름을 남기지 않는다", async () => {
    const handle = playbackWith();
    expect((await change(handle, { add: [SHOP] })).status).toBe(200);
    await foundBy(handle);

    expect(
      log.mock.calls.flat().map((line) => String(line).replace(/\d+ms$/, "ms")),
    ).toEqual(["/api/projects/added ms", "/api/projects/found ms"]);
  });

  context("새로 추가한 것의 기록을 읽는 데 오래 걸리는 경우", () => {
    it("기다리지 않고 답하고, 그 바로 뒤의 상태는 이미 읽는 중이다", async () => {
      const release = holdIndexing(
        join(dirs.sessions, SHOP, "shop-0001", "subagents", "agent-slow.jsonl"),
      );
      const handle = playbackWith();
      const during = await Promise.race([
        change(handle, { add: [SHOP] }).then(
          async () => (await answerOf(handle, "/api/status")).body,
        ),
        Bun.sleep(3000).then(() => null),
      ]);
      await release();

      expect(during as StatusResponse | null).toMatchObject({
        reading: true,
        index: { state: "building", projects: [SHOP] },
      });
    });
  });

  context("기록이 많아 한 번 읽는 데도 오래 걸리는 경우", () => {
    it("저장 한 번에 기록을 한 번만 읽는다", async () => {
      const release = holdIndexing(
        join(dirs.sessions, SHOP, "shop-0001", "subagents", "agent-slow.jsonl"),
      );
      const handle = playbackWith();
      await opened.at(-1)?.readAhead();
      const read = spyOn(sessionLog, "findSessionFiles");

      try {
        const { status } = await change(handle, { add: [SHOP] });

        expect(status).toBe(200);
        expect(read).toHaveBeenCalledTimes(1);
      } finally {
        read.mockRestore();
        await release();
      }
    });
  });

  context("추가한 뒤 기록이 없어진 것을 뺀 경우", () => {
    it("답과 찾은 목록에서 빠지고, 남은 것의 주소 값은 그대로다", async () => {
      const handle = playbackWith();
      await change(handle, { add: [SHOP, NOTES] });
      rmSync(join(dirs.sessions, NOTES), { recursive: true });

      expect(await change(handle, { remove: [NOTES] })).toEqual({
        status: 200,
        body: { added: [SHOP] },
      });
      expect(
        (await foundBy(handle)).projects.map(({ key, isAdded }) => ({
          key,
          isAdded,
        })),
      ).toEqual([{ key: SHOP, isAdded: true }]);
    });
  });

  context("색이 다른 셋 가운데 첫째를 빼고 새것을 추가한 경우", () => {
    it("남은 것의 색이 그대로고, 첫째를 되돌리면 전의 색이며 넷이 모두 다르다", async () => {
      for (const name of ["sample-tools", "sample-zoo"]) {
        mkdirSync(join(cloneOf(name), ".git"), { recursive: true });
        mkdirSync(join(dirs.sessions, name));
        writeFileSync(
          sessionFile(name, `${name}-1`),
          `${toolUse({ sessionId: `${name}-1`, cwd: cloneOf(name), call: `toolu_${name}` })}\n`,
        );
      }
      const handle = playbackWith();
      for (const name of [SHOP, NOTES, "sample-tools"]) {
        await change(handle, { add: [name] });
      }

      await change(handle, { remove: [SHOP] });
      expect(await colorsBy(playbackWith())).toEqual({
        [NOTES]: 1,
        "sample-tools": 2,
      });

      await change(handle, { add: ["sample-zoo"] });
      await change(handle, { add: [SHOP] });
      expect(await colorsBy(playbackWith())).toEqual({
        [SHOP]: 0,
        [NOTES]: 1,
        "sample-tools": 2,
        "sample-zoo": 3,
      });
    });
  });

  context("이미 추가한 것을 또 추가하고, 없는 것을 빼는 경우", () => {
    it("성공으로 답한다", async () => {
      const handle = playbackWith();
      await change(handle, { add: [SHOP] });

      for (const again of [
        { add: [SHOP], remove: [NOTES] },
        { remove: ["nobody"] },
      ]) {
        expect((await change(handle, again)).status).toBe(200);
      }
    });
  });

  context("모르는 프로젝트가 섞여 반만 저장될 수 있는 경우", () => {
    it("없다고 답하고 아무것도 저장하지 않는다", async () => {
      const handle = playbackWith();
      await change(handle, { add: [NOTES] });

      expect(await change(handle, { add: [SHOP, "nobody"] })).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
      expect(await addedBy(handle)).toEqual([NOTES]);
    });
  });

  it.each([
    [
      "JSON이라고 적지 않은 몸",
      '{"add":["sample-shop"],"remove":[]}',
      "text/plain",
    ],
    ["JSON이 아닌 몸", "{", "application/json"],
    ["빈 몸", "", "application/json"],
    ["빼는 것이 없는 몸", '{"add":["sample-shop"]}', "application/json"],
    [
      "글자가 아닌 값",
      '{"add":["sample-shop",1],"remove":[]}',
      "application/json",
    ],
    [
      "더하는 것과 빼는 것에 같이 있는 프로젝트",
      '{"add":["sample-shop"],"remove":["sample-shop"]}',
      "application/json",
    ],
  ])("%s: 잘못된 요청이라 답하고 저장하지 않는다", async (_, body, type) => {
    expect(
      await answerOf(playbackWith(), "/api/projects/added", post(body, type)),
    ).toEqual({ status: 400, body: { error: "bad-request" } });
    expect(existsSync(listFile())).toBe(false);
  });

  context("목록 파일이 깨진 경우", () => {
    it("읽지 못했다고 답하고 파일의 글자를 그대로 둔다", async () => {
      mkdirSync(join(dir, "data"));
      writeFileSync(listFile(), '{"version":1,"projects":[');
      const handle = playbackWith();
      const refused = { status: 500, body: { error: "projects-unreadable" } };

      expect(await change(handle, { add: [SHOP] })).toEqual(refused);
      expect(await answerOf(handle, "/api/projects/found")).toEqual(refused);
      expect(readFileSync(listFile(), "utf8")).toBe(
        '{"version":1,"projects":[',
      );
    });
  });

  context("자료 폴더가 레포 안이라 로컬 경로가 커밋될 수 있는 경우", () => {
    it("저장하지 못했다고 답하고 파일을 쓰지 않는다", async () => {
      const dataDir = join(cloneOf(SHOP), "data");

      expect(await change(playbackWith({ dataDir }), { add: [SHOP] })).toEqual({
        status: 500,
        body: { error: "projects-unsaved" },
      });
      expect(existsSync(listFile(dataDir))).toBe(false);
    });
  });

  context("자료 폴더가 기록 폴더 안인 경우", () => {
    it("저장하지 못했다고 답하고 파일을 쓰지 않는다", async () => {
      const dataDir = join(dirs.sessions, "data");

      expect(await change(playbackWith({ dataDir }), { add: [SHOP] })).toEqual({
        status: 500,
        body: { error: "projects-unsaved" },
      });
      expect(existsSync(listFile(dataDir))).toBe(false);
    });
  });

  context("다른 사이트의 주소에서 와서 목록이 바뀔 수 있는 경우", () => {
    it("거절하고 파일을 쓰지 않는다. 자기 주소에서 온 것은 받는다", async () => {
      const server = startServer({ port: 0, handle: playbackWith() });
      const sendFrom = (origin: string) => {
        const { headers, ...request } = post(
          JSON.stringify({ add: [SHOP], remove: [] }),
        );

        return fetch(new URL("/api/projects/added", server.url), {
          ...request,
          headers: { ...(headers as Record<string, string>), Origin: origin },
        });
      };

      try {
        const refused = await sendFrom("https://example.com");

        expect(refused.status).toBe(403);
        expect(await refused.json()).toEqual({ error: "forbidden-origin" });
        expect(existsSync(listFile())).toBe(false);
        expect((await sendFrom(server.url.origin)).status).toBe(200);
      } finally {
        await server.stop(true);
      }
    });
  });
});
