import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  appendFileSync,
  chmodSync,
  closeSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer } from "@harness-studio/core";
import { dayRecords } from "../fixtures/day-records.ts";
import {
  denyLine,
  hookLine,
  judgeLine,
  type RecordDirs,
  type Records,
  toolResult,
  toolUse,
  trackLine,
  userText,
  writeRecords,
} from "../fixtures/records.ts";
import type {
  ActionSourceResponse,
  ActivityResponse,
  ApiError,
  BlockRun,
  ChangeEvent,
  DayResponse,
  PeriodResponse,
  ProjectsResponse,
  SessionPlacesResponse,
  StatusResponse,
  WorkStagesResponse,
} from "./contract.ts";
import { createDayReader } from "./day-routes.ts";
import { createRecordReader } from "./logs.ts";
import { gatherBlocks } from "./model/blocks.ts";
import { gatherHookDrift } from "./model/hook-drift.ts";
import { dayRangeOf } from "./model/range-records.ts";

import { createPlayback } from "./routes.ts";
import {
  createProjectList,
  projectListFileOf,
} from "./sources/project-list.ts";
import { openSessionIndex } from "./sources/session-index.ts";
import { context } from "./test/bdd.ts";
import {
  addProjects,
  createPlaybackWithAll,
  holdIndexing,
  settlePlaybacks,
} from "./test/playback.ts";

const NOW = new Date(2026, 11, 20, 12);
const DAY = "2026-12-19";
const DAY_BEFORE = "2026-12-18";
const SHOP_DAY = `/api/projects/sample-shop/days/${DAY}`;

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;

const write = (records: Records) => {
  dirs = writeRecords(dir, records);
  for (const { repo } of records.repos) {
    mkdirSync(join(dirs.repos, repo, ".git"), { recursive: true });
  }
};

type Settings = {
  sessionLogDir?: string | null;
  tempRoots?: string[];
  harnessDir?: string | null;
  dataDir?: string;
  wait?: () => Promise<void>;
};

const settingsWith = ({
  sessionLogDir = dirs.sessions,
  tempRoots = [],
  harnessDir = null,
  dataDir = join(dir, "data"),
}: Settings = {}) => ({
  config: {
    ruleLogDir: dirs.ruleLog,
    hookLogDir: dirs.hookLog,
    sessionLogDir,
    workLogFile: dirs.workLog,
    outsideHooksFile: join(dir, "outside-hooks.txt"),
    harnessDir,
    dataDir,
    tempRoots,
  },
  home: join(dir, "home"),
  now: () => NOW,
});
const playbackWith = ({ wait, ...settings }: Settings = {}) =>
  createPlaybackWithAll({ ...settingsWith(settings), ...(wait && { wait }) });
const handlerWith = (settings?: Settings) => playbackWith(settings).handle;

const ask = async <Body>(path: string, handler = handlerWith()) => {
  const response = await handler(new Request(`http://127.0.0.1:4310${path}`));
  if (response === null) throw new Error("앱이 맡지 않은 경로다");

  return { status: response.status, body: (await response.json()) as Body };
};
const dayOf = async (path: string, handler = handlerWith()) =>
  (await ask<DayResponse>(path, handler)).body;
const statusOf = async (handler: ReturnType<typeof handlerWith>) =>
  (await ask<StatusResponse>("/api/status", handler)).body;
const projectsOf = async (handler = handlerWith()) =>
  (await ask<ProjectsResponse>("/api/projects", handler)).body.projects;

/** 세션 파일이 하나라도 색인에 든 프로젝트다. */
const indexedProjects = async () => {
  const index = await openSessionIndex({ ...settingsWith(), repoRoots: [] });

  try {
    return ["sample-notes", "sample-shop"].filter((project) =>
      filesIn(join(dirs.sessions, project)).some(
        (file) => index.eventsOf(file) !== null,
      ),
    );
  } finally {
    index.close();
  }
};
const dropProject = async (name: string) => {
  const list = createProjectList(join(dir, "data"));
  const added = await list.read();
  if (typeof added === "string") throw new Error(added);
  await list.change({
    add: [],
    remove: added.clones.filter((clone) => clone.endsWith(name)),
  });
};

const filesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map((name) => join(folder, name))
    .filter((path) => statSync(path).isFile());

const sessionFile = (project: string, session: string) =>
  join(dirs.sessions, project, `${session}.jsonl`);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-day-"));
  write(dayRecords(NOW, join(dir, "repos")));
  log = spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(async () => {
  await settlePlaybacks();
  log.mockRestore();
  chmodSync(dirs.sessions, 0o755);
  rmSync(dir, { recursive: true, force: true });
});

describe("프로젝트 목록 경로", () => {
  it("프로젝트마다 이름과 마지막으로 일한 날을 낸다", async () => {
    expect(await projectsOf()).toEqual([
      {
        key: "sample-notes",
        name: "sample-notes",
        short: "SN",
        colorIndex: 0,
        lastDay: DAY,
      },
      {
        key: "sample-shop",
        name: "sample-shop",
        short: "SS",
        colorIndex: 1,
        lastDay: DAY,
      },
    ]);
  });

  context("행동이 하나도 없는 프로젝트가 있는 경우", () => {
    it("마지막 날을 비워 낸다", async () => {
      const records = dayRecords(NOW, join(dir, "repos"));
      write({
        ...records,
        repos: [...records.repos, { repo: "sample-empty", ruleFiles: [] }],
        sessions: [
          ...records.sessions,
          {
            project: "sample-empty",
            session: "empty-0001",
            lines: [
              userText({
                sessionId: "empty-0001",
                cwd: join(dir, "repos", "sample-empty"),
              }),
            ],
          },
        ],
      });

      expect(
        (await projectsOf()).map(({ key, lastDay }) => [key, lastDay]),
      ).toEqual([
        ["sample-empty", null],
        ["sample-notes", DAY],
        ["sample-shop", DAY],
      ]);
    });
  });

  context("추가한 프로젝트가 없는 경우", () => {
    it("빈 목록을 내고, 기록이 있는 프로젝트의 하루는 없다고 답한다", async () => {
      const { handle } = createPlayback(settingsWith());

      expect(await projectsOf(handle)).toEqual([]);
      expect(await ask<ApiError>(SHOP_DAY, handle)).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
    });

    it("미리 읽은 뒤에도 어느 세션 파일도 색인에 없다", async () => {
      const playback = createPlayback(settingsWith());
      await playback.readAhead();

      expect(await statusOf(playback.handle)).toMatchObject({
        reading: false,
        index: { state: "ready", readFiles: 0, totalFiles: 0 },
      });
      expect(await indexedProjects()).toEqual([]);
    });
  });

  context("프로젝트 둘 가운데 하나만 추가한 경우", () => {
    it("추가한 것만 내고 약자와 색의 차례는 둘 다 추가했을 때와 같다", async () => {
      await addProjects(settingsWith(), ["sample-shop"]);
      const [only, ...rest] = await projectsOf();

      expect(rest).toEqual([]);
      expect(only).toMatchObject({
        key: "sample-shop",
        short: "SS",
        colorIndex: 1,
      });
    });
  });

  context("둘 다 추가해 읽은 뒤 하나를 뺀 경우", () => {
    it("남은 것의 이름과 약자가 그대로이고, 뺀 것의 세션 파일은 색인에 없다", async () => {
      const { handle, readAhead } = playbackWith();
      await readAhead();
      const before = await projectsOf(handle);
      await dropProject("sample-shop");

      expect(await projectsOf(handle)).toEqual(
        before.filter(({ key }) => key === "sample-notes"),
      );
      await readAhead();
      expect(await indexedProjects()).toEqual(["sample-notes"]);
    });
  });

  context("읽은 뒤 하나를 더 추가한 경우", () => {
    it("다음 답부터 그 프로젝트를 내고, 미리 읽기는 그 세션 파일까지 읽은 뒤 끝난다", async () => {
      await addProjects(settingsWith(), ["sample-notes"]);
      const { handle, readAhead } = playbackWith();
      await readAhead();
      await addProjects(settingsWith(), ["sample-shop"]);

      expect((await projectsOf(handle)).map(({ key }) => key)).toEqual([
        "sample-notes",
        "sample-shop",
      ]);
      await readAhead();
      expect(await indexedProjects()).toEqual(["sample-notes", "sample-shop"]);
      expect((await statusOf(handle)).index).toMatchObject({
        state: "ready",
        projects: [],
      });
    });
  });

  context(
    "색인한 뒤 목록 파일이 깨진 채 켜서 색인을 모두 지울 수 있는 경우",
    () => {
      it("목록을 읽지 못했다고 답하고, 읽는 중이라고 하지 않고, 색인을 그대로 둔다", async () => {
        await playbackWith().readAhead();
        writeFileSync(projectListFileOf(join(dir, "data")), "{");
        const { handle, readAhead } = playbackWith();
        await readAhead();

        expect(await ask<ApiError>("/api/projects", handle)).toEqual({
          status: 500,
          body: { error: "projects-unreadable" },
        });
        expect(await statusOf(handle)).toMatchObject({
          reading: false,
          index: { state: "ready", projects: [] },
        });
        expect(await indexedProjects()).toEqual([
          "sample-notes",
          "sample-shop",
        ]);
      });
    },
  );

  context("세션 기록의 폴더를 못 읽은 채 다시 켠 경우", () => {
    it("색인을 그대로 둔다", async () => {
      await playbackWith().readAhead();
      chmodSync(dirs.sessions, 0);
      await playbackWith().readAhead();
      chmodSync(dirs.sessions, 0o755);

      expect(await indexedProjects()).toEqual(["sample-notes", "sample-shop"]);
    });
  });

  context("추가한 목록 파일이 깨진 경우", () => {
    it("기록을 묻는 답은 목록을 읽지 못했다고 하고, 상태는 그대로 답한다", async () => {
      const { config } = settingsWith();
      mkdirSync(config.dataDir, { recursive: true });
      writeFileSync(projectListFileOf(config.dataDir), "{");
      const handler = handlerWith();

      for (const path of [
        "/api/projects",
        "/api/session-places",
        SHOP_DAY,
        "/api/rules",
      ]) {
        expect(await ask<ApiError>(path, handler)).toEqual({
          status: 500,
          body: { error: "projects-unreadable" },
        });
      }
      expect((await ask<StatusResponse>("/api/status", handler)).status).toBe(
        200,
      );
    });
  });

  context("임시 폴더에서 시작한 세션만 있는 경우", () => {
    it("프로젝트를 내지 않는다", async () => {
      expect(await projectsOf(handlerWith({ tempRoots: [dir] }))).toEqual([]);
    });
  });
});

describe("어느 프로젝트인지 적히지 않은 세션", () => {
  context("지워진 폴더에서 시작한 세션이 있는 경우", () => {
    const sessionIn = (
      session: string,
      folder: string,
      { at, calls }: { at: Date; calls: string[] },
    ) => ({
      project: session,
      session,
      lines: [
        userText({ sessionId: session, cwd: folder }),
        ...calls.map((call) =>
          toolUse({
            sessionId: session,
            cwd: folder,
            timestamp: at.toISOString(),
            call,
            message: `msg_${call}`,
          }),
        ),
      ],
    });
    const placesOf = async (handler = handlerWith()) =>
      (await ask<SessionPlacesResponse>("/api/session-places", handler)).body;
    const GUESSED_CALLS = ["call-guess-1", "call-guess-2"];

    beforeEach(() => {
      const records = dayRecords(NOW, join(dir, "repos"));
      write({
        ...records,
        sessions: [
          ...records.sessions,
          sessionIn("gone-guess", join(dir, "old", "sample-shop-cart"), {
            at: new Date(2026, 11, 19, 20),
            calls: GUESSED_CALLS,
          }),
          sessionIn("gone-lost-1", join(dir, "old", "cart"), {
            at: new Date(2026, 11, 10, 9),
            calls: ["call-lost-1", "call-lost-2"],
          }),
          sessionIn("gone-lost-2", join(dir, "old", "cart"), {
            at: new Date(2026, 11, 11, 9),
            calls: ["call-lost-2", "call-lost-3"],
          }),
        ],
      });
    });

    it("이름으로 짐작한 세션의 행동은 그 프로젝트의 하루에 든다", async () => {
      const calls = (await dayOf(SHOP_DAY)).actions.map(({ call }) => call);

      expect(GUESSED_CALLS.filter((call) => calls.includes(call))).toEqual(
        GUESSED_CALLS,
      );
    });

    it("어느 프로젝트인지 모르는 세션을 프로젝트로 내지 않는다", async () => {
      expect((await projectsOf()).map(({ key }) => key)).toEqual([
        "sample-notes",
        "sample-shop",
      ]);
    });

    it("짐작한 세션의 수를 프로젝트마다 내고, 모르는 세션의 수를 낸다", async () => {
      const { guessed, unknown } = await placesOf();

      expect(guessed).toEqual([{ project: "sample-shop", sessions: 1 }]);
      expect(unknown).toEqual({ sessions: 2 });
    });

    it("폴더의 경로를 싣지 않는다", async () => {
      expect(JSON.stringify(await placesOf())).not.toContain("cart");
    });

    context("시험 세션뿐인 경우", () => {
      it("모르는 세션을 0으로 낸다", async () => {
        const places = await placesOf(handlerWith({ tempRoots: [dir] }));

        expect(places.guessed).toEqual([]);
        expect(places.unknown).toEqual({ sessions: 0 });
      });
    });

    context("세션 기록 폴더를 읽지 못하는 경우", () => {
      it("0이 아니라 읽지 못했다고 답한다", async () => {
        expect(
          await ask<ApiError>(
            "/api/session-places",
            handlerWith({ sessionLogDir: join(dir, "missing") }),
          ),
        ).toEqual({ status: 500, body: { error: "unreadable" } });
      });
    });
  });
});

describe("하루 경로", () => {
  it("그날의 모든 세션과 맡긴 에이전트의 행동을 작업으로 묶어 낸다", async () => {
    const { status, body } = await ask<DayResponse>(SHOP_DAY);

    expect(status).toBe(200);
    expect(body).toMatchObject({
      project: "sample-shop",
      day: DAY,
      hasStageRecord: true,
      unreadAgentFiles: 0,
    });
    expect(body.actions).toHaveLength(70);
    expect(
      body.actions.filter(({ delegated }) => delegated !== null),
    ).toHaveLength(12);
    expect(
      body.actions.filter(
        ({ delegated }) => delegated !== null && delegated.by === null,
      ),
    ).toEqual([]);
    expect(
      body.works
        .map(({ key, name, nameFrom, kind }) => [key, name, nameFrom, kind])
        .sort(),
    ).toMatchObject([
      ["b:feature/search-box", "feature/search-box", "branch", "work"],
      [
        expect.stringContaining("feature/stock-alert"),
        expect.any(String),
        "branch",
        "work",
      ],
      ["s:day-0004", expect.any(String), "session", "session"],
      ["t:cart-total", "장바구니 합계 고치기", "title", "work"],
    ]);
  });

  it("다른 프로젝트의 같은 트랙에 적힌 이름을 가져오지 않는다", async () => {
    const { works, actions } = await dayOf(
      `/api/projects/sample-notes/days/${DAY}`,
    );

    expect(actions).toHaveLength(4);
    expect(works).toMatchObject([{ key: "t:cart-total", nameFrom: "track" }]);
  });

  context(
    "한 작업에서 커밋 둘과 PR 하나를 만들고 커밋 하나가 실패한 경우",
    () => {
      it("만든 행동 셋을 그 때와 같이 낸다", async () => {
        const { actions } = await dayOf(SHOP_DAY);
        const at = (minute: number, second: number) =>
          new Date(2026, 11, 19, 0, minute, second).toISOString();

        expect(
          actions
            .filter(({ made }) => made.length > 0)
            .map(({ work, startedAt, made }) => ({ work, startedAt, made })),
        ).toEqual([
          { work: "t:cart-total", startedAt: at(34, 42), made: ["commit"] },
          { work: "t:cart-total", startedAt: at(36, 24), made: ["commit"] },
          { work: "t:cart-total", startedAt: at(39, 56), made: ["pr"] },
        ]);
      });
    },
  );

  context("그날에 게이트가 돈 경우", () => {
    it("이 프로젝트의 것만 때의 차례로 결과 · 까닭 · 부른 행동과 같이 낸다", async () => {
      const { actions, checks } = await dayOf(SHOP_DAY);
      expect(checks).toEqual([]);
      const shell = actions.find(
        ({ tool, agent }) => tool === "Bash" && agent === "day-0004",
      );
      if (!shell) throw new Error("견본에 셸 행동이 없다");

      const records = dayRecords(NOW, join(dir, "repos"));
      const gateLine = (
        at: string,
        word: string,
        detail: string,
        session = "day-0004",
      ) =>
        hookLine({
          at,
          hook: "tests-pass",
          word,
          detail,
          session,
          ms: 0,
          call: "",
          origin: "gate",
        });
      write({
        ...records,
        hookLog: [
          ...records.hookLog,
          gateLine(`${DAY}T23:59:03`, "error", ""),
          gateLine(`${DAY}T23:59:01`, "skip", "prci"),
          gateLine(`${DAY}T23:59:02`, "pass", ""),
          gateLine(`${DAY}T23:59:02`, "blocked", "failed", "day-0005"),
          gateLine(shell.startedAt, "blocked", "failed"),
        ],
      });

      expect(
        (await dayOf(SHOP_DAY)).checks.map(({ outcome, reason, call }) => [
          outcome,
          reason,
          call,
        ]),
      ).toEqual([
        ["blocked", "failed", shell.call],
        ["skipped", "prci", null],
        ["passed", null, null],
        ["error", null, null],
      ]);
    });
  });

  context("판정에서 위반이 난 경우", () => {
    it("그날의 위반을 작업과 같이 내고 훅 막음의 수는 그대로다", async () => {
      const { violations, actions } = await dayOf(SHOP_DAY);
      const at = (hour: number, minute: number) =>
        new Date(2026, 11, 19, hour, minute).toISOString();

      expect(
        violations.map(({ work, stage, at: time, rule }) => [
          work,
          stage,
          new Date(time).toISOString(),
          rule,
        ]),
      ).toEqual([
        ["t:cart-total", "implement", at(0, 18), "sample-day-rule"],
        ["t:cart-total", "implement", at(0, 18), "sample-day-name-rule"],
        [null, "plan", at(1, 20), "sample-day-rule"],
      ]);
      expect(actions.flatMap(({ blocks }) => blocks)).toHaveLength(3);
    });

    it("적힌 레포 이름보다 세션의 프로젝트를 따르고, 세션이 없는 판정은 내지 않는다", async () => {
      const records = dayRecords(NOW, join(dir, "repos"));
      const judged = (rule: string, session: string | undefined) =>
        judgeLine({
          t: `${DAY}T03:00:00`,
          repo: "sample-shop",
          branch: "feature/no-such-work",
          call: `judge-${rule}`,
          rule,
          session,
        });
      write({
        ...records,
        ruleLog: [
          judged("in-notes", "day-0005"),
          judged("in-shop", "day-0004"),
          judged("no-session", undefined),
          judged("unknown-session", "nobody"),
        ],
      });
      const rulesOf = async (project: string) =>
        (await dayOf(`/api/projects/${project}/days/${DAY}`)).violations.map(
          ({ rule }) => rule,
        );

      expect(await rulesOf("sample-shop")).toEqual(["in-shop"]);
      expect(await rulesOf("sample-notes")).toEqual(["in-notes"]);
    });
  });

  context("방금까지 일한 작업이 있는 경우", () => {
    it("그 작업이 돈다고 낸다", async () => {
      appendFileSync(
        sessionFile("sample-shop", "day-0004"),
        `${toolUse({
          sessionId: "day-0004",
          cwd: join(dir, "repos", "sample-shop"),
          gitBranch: "feature/now",
          call: "toolu_now",
          timestamp: new Date(NOW.getTime() - 60_000).toISOString(),
        })}\n`,
      );
      const today = await dayOf("/api/projects/sample-shop/days/2026-12-20");

      expect(today.works.map(({ key, running }) => [key, running])).toEqual([
        ["b:feature/now", true],
      ]);
      expect(
        (await dayOf(SHOP_DAY)).works.filter(({ running }) => running),
      ).toEqual([]);
    });
  });

  it("폴더의 경로와 명령을 싣지 않는다", async () => {
    const texts = [
      JSON.stringify(await projectsOf()),
      JSON.stringify(await dayOf(SHOP_DAY)),
    ];

    for (const text of texts) {
      expect(text).not.toContain(dir);
      expect(text).not.toContain("echo sample");
      expect(text).not.toContain("git commit");
    }
  });

  context("그날에 한 행동이 없는 경우", () => {
    it("오류가 아니라 빈 하루를 낸다", async () => {
      const { status, body } = await ask<DayResponse>(
        "/api/projects/sample-shop/days/2026-12-20",
      );

      expect(status).toBe(200);
      expect(body).toMatchObject({ works: [], actions: [], instructions: [] });
    });
  });

  context("지운 훅의 막음이 두 기록에 남아 있는 경우", () => {
    it("막음으로 내지 않는다", async () => {
      const records = dayRecords(NOW, join(dir, "repos"));
      const call = "toolu_day-0004_1_1";
      const removed = { repo: "sample-shop", session: "day-0004", call };
      write({
        ...records,
        ruleLog: [
          ...records.ruleLog,
          denyLine({ ...removed, rule: "whole-read", hook: "whole-read" }),
        ],
        hookLog: [
          ...records.hookLog,
          hookLine({ ...removed, at: `${DAY}T10:00:00`, hook: "whole-read" }),
        ],
      });
      const { actions } = await dayOf(SHOP_DAY);

      expect(actions.find((action) => action.call === call)?.blocks).toEqual(
        [],
      );
    });
  });

  context("맡긴 에이전트의 파일 하나를 읽을 권한이 없는 경우", () => {
    it("읽은 행동은 내고 못 읽은 파일의 수를 낸다", async () => {
      const [agentFile = ""] = filesIn(dirs.sessions).filter(
        (path) => path.includes("subagents") && path.endsWith(".jsonl"),
      );
      chmodSync(agentFile, 0o000);
      const { actions, unreadAgentFiles } = await dayOf(SHOP_DAY);

      expect(actions).toHaveLength(64);
      expect(unreadAgentFiles).toBe(1);
    });
  });

  context("그날이 되기 전에 마지막으로 고친 세션 파일이 있는 경우", () => {
    it("그 파일을 읽지 않는다", async () => {
      const old = new Date(2026, 11, 18, 23);
      utimesSync(sessionFile("sample-shop", "day-0004"), old, old);

      expect((await dayOf(SHOP_DAY)).works.map(({ key }) => key)).not.toContain(
        "s:day-0004",
      );
    });
  });

  context("이른 날을 열고 늦은 날을 연 뒤 이른 날을 다시 여는 경우", () => {
    it("앞서 읽은 파일의 값을 그대로 쓴다", async () => {
      const cwd = join(dir, "repos", "sample-shop");
      const lineOf = (call: string, hour: number) =>
        toolUse({
          sessionId: "early-0001",
          cwd,
          call,
          timestamp: new Date(2026, 11, 18, hour).toISOString(),
        });
      const records = dayRecords(NOW, join(dir, "repos"));
      write({
        ...records,
        sessions: [
          ...records.sessions,
          {
            project: "sample-shop",
            session: "early-0001",
            lines: [lineOf("toolu_early", 10)],
            subagents: [
              {
                agent: "early",
                toolUseId: "toolu_early",
                lines: [lineOf("toolu_early_help", 11)],
              },
            ],
          },
        ],
      });
      const early = filesIn(dirs.sessions).filter((path) =>
        path.includes("early"),
      );
      const changed = new Date(2026, 11, 18, 12);
      for (const file of early) utimesSync(file, changed, changed);
      const handler = handlerWith();
      const path = `/api/projects/sample-shop/days/${DAY_BEFORE}`;

      const before = await dayOf(path, handler);
      expect(before.actions.map(({ call }) => call)).toContain(
        "toolu_early_help",
      );
      await dayOf(SHOP_DAY, handler);
      for (const file of early.filter((each) => each.includes("subagents"))) {
        if (file.endsWith(".jsonl")) chmodSync(file, 0o000);
      }

      expect((await dayOf(path, handler)).actions).toEqual(before.actions);
    });
  });

  context("날의 꼴이 틀리거나 없는 날인 경우", () => {
    it("잘못된 요청으로 답한다", async () => {
      for (const day of ["2026-13-01", "2026-02-30", "2026-1-1", "today"]) {
        expect(
          await ask<ApiError>(`/api/projects/sample-shop/days/${day}`),
        ).toEqual({ status: 400, body: { error: "bad-request" } });
      }
    });
  });

  context("모르는 프로젝트인 경우", () => {
    it("없다고 답한다", async () => {
      expect(await ask<ApiError>(`/api/projects/nowhere/days/${DAY}`)).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
    });
  });
});

describe("날마다의 수 경로", () => {
  const TODAY = "2026-12-20";
  const activityPath = (project: string, day = TODAY) =>
    `/api/projects/${project}/activity/${day}`;
  const indexed = async () => {
    const { handle, readAhead } = playbackWith();
    await readAhead();

    return handle;
  };
  const activityOf = async (
    project: string,
    handler: ReturnType<typeof handlerWith>,
  ) => (await ask<ActivityResponse>(activityPath(project), handler)).body;
  const actionsOn = ({ days }: ActivityResponse, day: string) =>
    days.find((counted) => counted.day === day)?.actions;
  /** 다른 세션보다 이른 2026-12-10에 `sample-notes`의 세션 하나를 더한다. */
  const writeEarlyNotes = () => {
    const records = dayRecords(NOW, join(dir, "repos"));
    write({
      ...records,
      sessions: [
        ...records.sessions,
        {
          project: "sample-notes",
          session: "early-0001",
          lines: [
            toolUse({
              sessionId: "early-0001",
              cwd: join(dir, "repos", "sample-notes"),
              timestamp: new Date(2026, 11, 10, 9).toISOString(),
              call: "toolu_early",
            }),
          ],
        },
      ],
    });
  };

  it("그 프로젝트의 30일을 내고, 기록이 시작되기 전의 날과 0번인 날을 가른다", async () => {
    const { project, firstDay, days } = await activityOf(
      "sample-shop",
      await indexed(),
    );

    expect({ project, firstDay }).toEqual({
      project: "sample-shop",
      firstDay: "2026-12-15",
    });
    expect(days).toHaveLength(30);
    expect(days.slice(-7)).toEqual([
      {
        day: "2026-12-14",
        actions: { none: "no-record" },
        blocks: { none: "no-record" },
      },
      {
        day: "2026-12-15",
        actions: { value: 2 },
        blocks: { none: "no-record" },
      },
      {
        day: "2026-12-16",
        actions: { value: 0 },
        blocks: { none: "no-record" },
      },
      {
        day: "2026-12-17",
        actions: { value: 2 },
        blocks: { none: "no-record" },
      },
      {
        day: "2026-12-18",
        actions: { value: 9 },
        blocks: { none: "no-record" },
      },
      { day: DAY, actions: { value: 70 }, blocks: { value: 3 } },
      { day: TODAY, actions: { value: 0 }, blocks: { value: 0 } },
    ]);
  });

  it("하루의 답과 같은 수를 낸다", async () => {
    const handler = await indexed();

    for (const project of ["sample-shop", "sample-notes"]) {
      const { actions } = await dayOf(
        `/api/projects/${project}/days/${DAY}`,
        handler,
      );
      const counted = (await activityOf(project, handler)).days.find(
        ({ day }) => day === DAY,
      );

      expect(counted).toEqual({
        day: DAY,
        actions: { value: actions.length },
        blocks: { value: actions.flatMap(({ blocks }) => blocks).length },
      });
    }
  });

  context(
    "다른 프로젝트의 가장 이른 세션 파일을 지우고 서버를 다시 켠 경우",
    () => {
      it("그 구간이 0번에서 기록 없음으로 바뀐다", async () => {
        writeEarlyNotes();
        const before = await indexed();

        expect(
          actionsOn(await activityOf("sample-notes", before), "2026-12-10"),
        ).toEqual({ value: 1 });
        expect(
          actionsOn(await activityOf("sample-shop", before), "2026-12-10"),
        ).toEqual({ value: 0 });

        rmSync(sessionFile("sample-notes", "early-0001"));
        const after = await indexed();

        for (const project of ["sample-notes", "sample-shop"]) {
          expect(
            actionsOn(await activityOf(project, after), "2026-12-10"),
          ).toEqual({ none: "no-record" });
        }
      });
    },
  );

  context(
    "빼기 전에 시작한 요청이 뺀 프로젝트의 파일을 색인에 다시 넣은 경우",
    () => {
      it("남은 프로젝트의 기록이 시작되기 전의 날은 그대로 기록 없음이다", async () => {
        writeEarlyNotes();
        const { handle, readAhead } = playbackWith();
        await readAhead();
        await dropProject("sample-notes");
        await readAhead();
        const late = await openSessionIndex({
          ...settingsWith(),
          repoRoots: [],
        });
        await late.refresh([sessionFile("sample-notes", "early-0001")]);
        late.close();

        expect(await indexedProjects()).toEqual([
          "sample-notes",
          "sample-shop",
        ]);
        expect(
          actionsOn(await activityOf("sample-shop", handle), "2026-12-10"),
        ).toEqual({ none: "no-record" });
      });
    },
  );

  context("부른 번호가 없는 거절 줄과 결과에만 남은 막힘이 있는 경우", () => {
    it("거절 줄과 이은 막힘은 세고, 결과로만 아는 막힘은 세지 않는다", async () => {
      const at = new Date(2026, 11, 19, 9);
      const line = {
        sessionId: "day-0001",
        cwd: join(dir, "repos", "sample-shop"),
        timestamp: at.toISOString(),
      };
      const blocked = (call: string, content: string) => [
        toolUse({ ...line, call, message: `msg_${call}` }),
        toolResult({ ...line, call, content }),
      ];
      appendFileSync(
        sessionFile("sample-shop", "day-0001"),
        [
          ...blocked("linked", "[sample-name-guard] 막음: 예시"),
          ...blocked(
            "result-only",
            "PreToolUse:Bash hook error: [/home/user/.claude/hooks/own-guard.sh]: 예시",
          ),
        ]
          .map((text) => `${text}\n`)
          .join(""),
      );
      appendFileSync(
        join(dirs.ruleLog, "2026-12.jsonl"),
        `${denyLine({
          t: at.toISOString(),
          repo: "sample-shop",
          session: "day-0001",
          call: undefined,
          hook: "sample-name-guard",
          rule: "sample-name-guard/pattern-a",
        })}\n`,
      );
      const { days } = await activityOf("sample-shop", await indexed());

      expect(days.find(({ day }) => day === DAY)?.blocks).toEqual({ value: 4 });
    });
  });

  context("날의 꼴이 틀리거나 모르는 프로젝트인 경우", () => {
    it("저마다 잘못된 요청과 없다고 답한다", async () => {
      for (const day of ["2026-13-01", "2026-02-30", "yesterday"]) {
        expect(await ask<ApiError>(activityPath("sample-shop", day))).toEqual({
          status: 400,
          body: { error: "bad-request" },
        });
      }
      expect(await ask<ApiError>(activityPath("nobody"))).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
    });
  });
});

describe("작업의 단계 경로", () => {
  const stagesPath = (project: string, work: string) =>
    `/api/projects/${project}/works/${encodeURIComponent(work)}/stages`;
  const stagesOf = async (
    project: string,
    work: string,
    handler = handlerWith(),
  ) => (await ask<WorkStagesResponse>(stagesPath(project, work), handler)).body;
  const localIso = (day: number, hour: number, minute: number) =>
    new Date(2026, 11, day, hour, minute).toISOString();

  it("작업이 걸친 날과, 단계마다 한 할 일과 이유를 때의 차례로 낸다", async () => {
    const { project, work, days, starts } = await stagesOf(
      "sample-shop",
      "t:cart-total",
    );

    expect({ project, work }).toEqual({
      project: "sample-shop",
      work: "t:cart-total",
    });
    expect(days.map(({ day }) => day)).toEqual([
      "2026-12-15",
      "2026-12-17",
      DAY_BEFORE,
      DAY,
    ]);
    expect(
      starts.map(({ at, ...start }) => ({
        ...start,
        at: new Date(at).toISOString(),
      })),
    ).toEqual([
      {
        stage: "design",
        at: localIso(15, 10, 0),
        todo: "합계의 뜻을 정한다",
        why: "합계가 화면마다 다르다",
      },
      {
        stage: "plan",
        at: localIso(17, 10, 0),
        todo: "고칠 차례를 적는다",
        why: "한 번에 고치면 어디서 틀렸는지 모른다",
      },
      {
        stage: "plan",
        at: localIso(18, 23, 50),
        todo: "합계의 식을 나눈다",
        why: "나눈 식은 따로 시험할 수 있다",
      },
      {
        stage: "implement",
        at: localIso(18, 23, 56),
        todo: "합계의 식을 고친다",
        why: "할인이 두 번 빠진다",
      },
      {
        stage: "review",
        at: localIso(19, 0, 25),
        todo: "고친 식을 다시 본다",
        why: "이유 없음",
      },
      {
        stage: "wrap-up",
        at: localIso(19, 0, 35),
        todo: "고친 것을 올린다",
        why: "고친 식을 쓰게 한다",
      },
    ]);
  });

  it("모든 작업의 날과 때가 하루의 답과 같다", async () => {
    const handler = handlerWith();

    for (const project of ["sample-shop", "sample-notes"]) {
      const answers: DayResponse[] = [];
      for (const day of [15, 16, 17, 18, 19, 20]) {
        answers.push(
          await dayOf(`/api/projects/${project}/days/2026-12-${day}`, handler),
        );
      }
      const works = new Set(
        answers.flatMap((answer) => answer.works.map(({ key }) => key)),
      );
      expect(works.size).toBeGreaterThan(0);

      for (const work of works) {
        const expected = answers.flatMap(({ day, actions }) => {
          const own = actions.filter((action) => action.work === work);
          const [first] = own;
          const last = own.at(-1);

          return first && last
            ? [{ day, startedAt: first.startedAt, endedAt: last.startedAt }]
            : [];
        });

        expect((await stagesOf(project, work, handler)).days).toEqual(expected);
      }
    }
  });

  context("다른 프로젝트에 같은 트랙의 작업이 있는 경우", () => {
    it("그 프로젝트의 할 일을 가져오지 않는다", async () => {
      const { days, starts } = await stagesOf("sample-notes", "t:cart-total");

      expect(days.map(({ day }) => day)).toEqual([DAY]);
      expect(starts).toEqual([]);
    });
  });

  context("모르는 작업이거나 모르는 프로젝트인 경우", () => {
    it("없다고 답한다", async () => {
      const refused = { status: 404, body: { error: "not-found" } };

      expect(
        await ask<unknown>(stagesPath("sample-shop", "t:nothing")),
      ).toEqual(refused);
      expect(await ask<unknown>(stagesPath("nobody", "t:cart-total"))).toEqual(
        refused,
      );
    });
  });

  it("할 일과 이유를 색인과 로그에 남기지 않는다", async () => {
    const { handle, readAhead } = playbackWith();
    await readAhead();
    const { starts } = await stagesOf("sample-shop", "t:cart-total", handle);
    const texts = starts.flatMap(({ todo, why }) => [todo, why]);
    const kept = filesIn(join(dir, "data")).map((file) => readFileSync(file));
    const logged = JSON.stringify(log.mock.calls);

    expect(texts).toHaveLength(12);
    expect(kept.length).toBeGreaterThan(0);
    expect(
      texts.filter((text) => kept.some((bytes) => bytes.includes(text))),
    ).toEqual([]);
    expect(texts.filter((text) => logged.includes(text))).toEqual([]);
    expect(logged).not.toContain("cart-total");
  });
});

describe("작업이 일한 날", () => {
  context("세션 파일을 고친 때가 그 세션이 일한 때와 다른 경우", () => {
    const TODAY = "2026-12-20";
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour);
    const worked = (
      session: string,
      call: string,
      when: Date,
      branch: string,
    ) =>
      toolUse({
        sessionId: session,
        cwd: join(dir, "repos", "sample-shop"),
        call,
        message: `msg_${call}`,
        timestamp: when.toISOString(),
        gitBranch: branch,
      });
    const touch = (path: string, when: Date) => {
      utimesSync(path, when, when);
    };
    const writeSessions = (sessions: Records["sessions"]) => {
      rmSync(dirs.sessions, { recursive: true });
      write({
        ruleLog: [],
        hookLog: [],
        repos: [{ repo: "sample-shop", ruleFiles: [] }],
        sessions,
      });
    };
    const lastDayOf = async (handler: ReturnType<typeof handlerWith>) =>
      (await projectsOf(handler)).find(({ key }) => key === "sample-shop")
        ?.lastDay;

    context("앞 이름의 브랜치에서 일한 세션이 전날 끝난 경우", () => {
      it("갈라진 브랜치의 오늘 행동을 앞 이름의 작업에 넣고, 그 작업의 단계를 낸다", async () => {
        writeSessions([
          {
            project: "p",
            session: "parent",
            lines: [
              worked("parent", "toolu_parent", at(19, 10), "feature/cart"),
            ],
          },
          {
            project: "p",
            session: "phase",
            lines: [
              worked("phase", "toolu_phase", at(20, 10), "feature/cart--api"),
            ],
          },
        ]);
        touch(sessionFile("p", "parent"), at(19, 10));
        touch(sessionFile("p", "phase"), at(20, 10));
        const { handle, readAhead } = playbackWith();
        await readAhead();

        const { works, actions } = await dayOf(
          `/api/projects/sample-shop/days/${TODAY}`,
          handle,
        );
        const { status, body } = await ask<WorkStagesResponse>(
          `/api/projects/sample-shop/works/${encodeURIComponent(works[0]?.key ?? "")}/stages`,
          handle,
        );

        expect(
          works.map(({ key, continuesBefore }) => [key, continuesBefore]),
        ).toEqual([["b:feature/cart", true]]);
        expect(actions.map(({ call, work }) => [call, work])).toEqual([
          ["toolu_phase", "b:feature/cart"],
        ]);
        expect(status).toBe(200);
        expect(body.days.map(({ day }) => day)).toEqual([DAY, TODAY]);
      });
    });

    context("같은 브랜치에서 일한 다른 세션이 전날 끝난 경우", () => {
      it("오늘의 작업이 앞날에서 이어졌다고 낸다", async () => {
        writeSessions([
          {
            project: "p",
            session: "first",
            lines: [worked("first", "toolu_first", at(19, 10), "docs/guide")],
          },
          {
            project: "p",
            session: "second",
            lines: [worked("second", "toolu_second", at(20, 10), "docs/guide")],
          },
        ]);
        touch(sessionFile("p", "first"), at(19, 10));
        touch(sessionFile("p", "second"), at(20, 10));
        const { handle, readAhead } = playbackWith();
        await readAhead();

        const { works, actions } = await dayOf(
          `/api/projects/sample-shop/days/${TODAY}`,
          handle,
        );

        expect(
          works.map(({ key, continuesBefore }) => [key, continuesBefore]),
        ).toEqual([["b:docs/guide", true]]);
        expect(actions.map(({ call }) => call)).toEqual(["toolu_second"]);
      });
    });

    context("기준 브랜치에서 일한 다른 세션이 전날 끝난 경우", () => {
      it("세션마다 다른 작업이라 이어졌다고 하지 않는다", async () => {
        writeSessions([
          {
            project: "p",
            session: "first",
            lines: [worked("first", "toolu_first", at(19, 10), "main")],
          },
          {
            project: "p",
            session: "second",
            lines: [worked("second", "toolu_second", at(20, 10), "main")],
          },
        ]);
        touch(sessionFile("p", "first"), at(19, 10));
        touch(sessionFile("p", "second"), at(20, 10));
        const { handle, readAhead } = playbackWith();
        await readAhead();

        const { works } = await dayOf(
          `/api/projects/sample-shop/days/${TODAY}`,
          handle,
        );

        expect(
          works.map(({ key, continuesBefore }) => [key, continuesBefore]),
        ).toEqual([["s:second", false]]);
      });
    });

    context("어제 일한 세션에 오늘 글만 붙은 경우", () => {
      it("마지막으로 일한 날은 다른 세션이 오늘 일한 날이다", async () => {
        writeSessions([
          {
            project: "p",
            session: "worker",
            lines: [
              worked("worker", "toolu_worker", at(20, 10), "feature/cart"),
            ],
          },
          {
            project: "p",
            session: "talker",
            lines: [
              worked("talker", "toolu_talker", at(19, 10), "feature/label"),
              userText({
                sessionId: "talker",
                cwd: join(dir, "repos", "sample-shop"),
                timestamp: at(20, 11).toISOString(),
              }),
            ],
          },
        ]);
        touch(sessionFile("p", "worker"), at(20, 10));
        touch(sessionFile("p", "talker"), at(20, 11));

        expect(await lastDayOf(handlerWith())).toBe(TODAY);
      });
    });

    context("맡긴 에이전트만 자정을 넘겨 일한 경우", () => {
      it("자정 뒤의 행동이 그날에 나오고, 마지막으로 일한 날도 그날이다", async () => {
        writeSessions([
          {
            project: "p",
            session: "owner",
            lines: [worked("owner", "toolu_owner", at(19, 23), "feature/cart")],
            subagents: [
              {
                agent: "night",
                toolUseId: "toolu_owner",
                lines: [
                  worked("owner", "toolu_night", at(20, 1), "feature/cart"),
                ],
              },
            ],
          },
        ]);
        touch(sessionFile("p", "owner"), at(19, 23));
        touch(
          join(dirs.sessions, "p", "owner", "subagents", "agent-night.jsonl"),
          at(20, 1),
        );
        const handler = handlerWith();

        const { actions } = await dayOf(
          `/api/projects/sample-shop/days/${TODAY}`,
          handler,
        );

        expect(actions.map(({ call, work }) => [call, work])).toEqual([
          ["toolu_night", "b:feature/cart"],
        ]);
        expect(await lastDayOf(handler)).toBe(TODAY);
      });
    });

    context(
      "전날 끝난 이어 연 세션이 있고, 원래 세션의 맡긴 에이전트만 자정을 넘긴 경우",
      () => {
        const writeResumed = (isCopied: boolean) => {
          const opened = worked("owner", "toolu_owner", at(19, 20), "main");
          const resumed = worked(
            "resumed",
            "toolu_resumed",
            at(19, 22),
            "main",
          );
          writeSessions([
            {
              project: "p",
              session: "owner",
              lines: [opened],
              subagents: [
                {
                  agent: "night",
                  toolUseId: "toolu_owner",
                  lines: [worked("owner", "toolu_night", at(20, 1), "main")],
                },
              ],
            },
            {
              project: "p",
              session: "resumed",
              lines: isCopied ? [opened, resumed] : [resumed],
            },
          ]);
          touch(sessionFile("p", "owner"), at(19, 20));
          touch(
            join(dirs.sessions, "p", "owner", "subagents", "agent-night.jsonl"),
            at(20, 1),
          );
          touch(sessionFile("p", "resumed"), at(19, 22));
        };

        const expectNightWorkIn = async (isCopied: boolean, key: string) => {
          writeResumed(isCopied);
          const { handle, readAhead } = playbackWith();
          await readAhead();

          const { works, actions } = await dayOf(
            `/api/projects/sample-shop/days/${TODAY}`,
            handle,
          );
          const { status, body } = await ask<WorkStagesResponse>(
            `/api/projects/sample-shop/works/${encodeURIComponent(key)}/stages`,
            handle,
          );

          expect(actions.map(({ call, work }) => [call, work])).toEqual([
            ["toolu_night", key],
          ]);
          expect(works.map(({ continuesBefore }) => continuesBefore)).toEqual([
            true,
          ]);
          expect(status).toBe(200);
          expect(body.days.map(({ day }) => day)).toEqual([DAY, TODAY]);
        };

        context("이어 연 세션이 원래 세션의 행동을 베낀 경우", () => {
          it("맡긴 행동을 이어 연 세션의 작업에 넣고, 그 키로 작업의 단계를 낸다", async () => {
            await expectNightWorkIn(true, "s:resumed");
          });
        });

        context("이어 연 세션이 원래 세션의 행동을 베끼지 않은 경우", () => {
          it("맡긴 행동을 원래 세션의 작업에 넣고, 그 키로 작업의 단계를 낸다", async () => {
            await expectNightWorkIn(false, "s:owner");
          });
        });
      },
    );
  });
});

describe("막히지 않은 행동의 원문 경로", () => {
  const CALL = "toolu_own_text";
  const COMMAND = "echo own-secret-1";
  const NEXT_COMMAND = "echo own-secret-2";
  const pathOf = (call: string) => `/api/actions/${call}/source`;
  const writeOwn = (command: string) => {
    const file = sessionFile("sample-shop", "own-text");
    writeFileSync(
      file,
      `${toolUse({
        sessionId: "own-text",
        cwd: join(dir, "repos", "sample-shop"),
        call: CALL,
        input: { command },
        timestamp: new Date(2026, 11, 19, 1).toISOString(),
      })}\n`,
    );

    return file;
  };
  const opened = async () => {
    const { handle } = playbackWith();
    const day = await dayOf(SHOP_DAY, handle);
    expect(day.actions.map(({ call }) => call)).toContain(CALL);
    expect(JSON.stringify(day)).not.toContain(COMMAND);

    return handle;
  };
  const commandOf = (
    command: string,
  ): { status: number; body: ActionSourceResponse } => ({
    status: 200,
    body: {
      call: CALL,
      action: {
        tool: "Bash",
        kind: "command",
        command: { text: command, length: command.length, cut: false },
      },
      description: null,
      speech: null,
    },
  });

  beforeEach(() => {
    writeOwn(COMMAND);
  });

  it("부른 행동의 원문을 가리지 않고 내고, 저장하지 말라고 한다", async () => {
    const handle = await opened();

    expect(await ask<ActionSourceResponse>(pathOf(CALL), handle)).toEqual(
      commandOf(COMMAND),
    );
    const response = await handle(
      new Request(`http://127.0.0.1:4310${pathOf(CALL)}`),
    );
    expect(response?.headers.get("cache-control")).toBe("no-store");
  });

  it("맡긴 에이전트의 행동도 낸다", async () => {
    const handle = await opened();
    const { actions } = await dayOf(SHOP_DAY, handle);
    const helped = actions.find(({ delegated }) => delegated !== null);
    if (helped === undefined) throw new Error("맡긴 행동이 없다");

    const { status, body } = await ask<ActionSourceResponse>(
      pathOf(helped.call),
      handle,
    );
    expect(status).toBe(200);
    expect(body).toMatchObject({
      call: helped.call,
      action: { tool: helped.tool },
    });
  });

  it("부른 뒤 색인과 로그에 원문이 없고, 부른 번호도 로그에 없다", async () => {
    const { handle, readAhead } = playbackWith();
    await readAhead();
    await ask(pathOf(CALL), handle);
    const kept = filesIn(join(dir, "data")).map((file) => readFileSync(file));
    const logged = JSON.stringify(log.mock.calls);

    expect(kept.length).toBeGreaterThan(0);
    expect(kept.some((bytes) => bytes.includes("own-secret"))).toBe(false);
    expect(logged).toContain("/api/actions/:call/source");
    expect(logged).not.toContain("own-secret");
    expect(logged).not.toContain(CALL);
  });

  it("원문을 담아 두지 않고 부를 때마다 기록에서 읽는다", async () => {
    const handle = await opened();
    await ask(pathOf(CALL), handle);
    const file = sessionFile("sample-shop", "own-text");
    const { atime, mtime } = statSync(file);
    writeOwn(NEXT_COMMAND);
    utimesSync(file, atime, mtime);

    expect(await ask<ActionSourceResponse>(pathOf(CALL), handle)).toEqual(
      commandOf(NEXT_COMMAND),
    );
  });

  it("이 컴퓨터의 화면이 아닌 출처와 호스트의 요청을 거절한다", async () => {
    const server = startServer({ port: 0, handle: await opened() });
    try {
      const from = async (headers: Record<string, string>) => {
        const response = await fetch(new URL(pathOf(CALL), server.url), {
          headers,
        });

        return { status: response.status, text: await response.text() };
      };

      expect((await from({})).status).toBe(200);
      const strangers: Record<string, string>[] = [
        { Origin: "https://other.example" },
        { Host: `rebound.example:${server.port}` },
      ];
      for (const headers of strangers) {
        const { status, text } = await from(headers);
        expect(status).toBe(403);
        expect(text).not.toContain("own-secret");
      }
    } finally {
      await server.stop(true);
    }
  });

  context("모르는 행동이거나 기록이 지워진 경우", () => {
    it("둘 다 없다고 답한다", async () => {
      const handle = await opened();
      const notFound: { status: number; body: ApiError } = {
        status: 404,
        body: { error: "not-found" },
      };

      expect(await ask<ApiError>(pathOf("toolu_nothing"), handle)).toEqual(
        notFound,
      );
      rmSync(sessionFile("sample-shop", "own-text"));
      expect(await ask<ApiError>(pathOf(CALL), handle)).toEqual(notFound);
    });
  });

  context("행동을 읽은 뒤에 그 프로젝트를 뺀 경우", () => {
    it("원문을 내지 않고 없다고 답한다", async () => {
      const handle = await opened();
      await dropProject("sample-shop");

      expect(await ask<ApiError>(pathOf(CALL), handle)).toEqual({
        status: 404,
        body: { error: "not-found" },
      });
    });
  });
});

describe("세션 기록 폴더", () => {
  context("세션 기록 폴더를 읽지 못하는 경우", () => {
    it("빈 답이 아니라 읽지 못했다고 답한다", async () => {
      const refused: { status: number; body: ApiError } = {
        status: 500,
        body: { error: "unreadable" },
      };
      const missing = handlerWith({ sessionLogDir: join(dir, "nowhere") });

      expect(await ask<ApiError>("/api/projects", missing)).toEqual(refused);
      expect(await ask<ApiError>(SHOP_DAY, missing)).toEqual(refused);

      chmodSync(dirs.sessions, 0o000);
      expect(await ask<ApiError>("/api/projects")).toEqual(refused);
      expect(await ask<ApiError>(SHOP_DAY)).toEqual(refused);
    });
  });

  context("읽는 동안 기록이 자라는 경우", () => {
    it("읽기 전용인 기록을 열고, 덧붙은 줄이 다음 답에 든다", async () => {
      const [hookFile = ""] = filesIn(dirs.hookLog);
      const appending = openSync(hookFile, "a");
      const files = filesIn(dir);
      for (const file of files) chmodSync(file, 0o444);
      const handler = handlerWith();
      const call = "toolu_day-0004_1_1";
      const blocksOf = async () =>
        (await dayOf(SHOP_DAY, handler)).actions.find(
          (action) => action.call === call,
        )?.blocks;

      try {
        expect(await blocksOf()).toEqual([]);
        writeSync(
          appending,
          `${hookLine({
            at: `${DAY}T10:00:00`,
            repo: "sample-shop",
            session: "day-0004",
            hook: "late-guard",
            call,
          })}\n`,
        );
        expect(await blocksOf()).toEqual([
          { hook: "late-guard", again: false },
        ]);
      } finally {
        closeSync(appending);
      }
      expect(
        filesIn(dir).filter((file) => !file.startsWith(join(dir, "data"))),
      ).toEqual(files);
    });
  });
});

describe("저장한 색인", () => {
  context("색인을 만든 뒤 서버를 다시 켠 경우", () => {
    const answersOf = async (handler: ReturnType<typeof handlerWith>) => [
      await projectsOf(handler),
      await dayOf(SHOP_DAY, handler),
      await dayOf(`/api/projects/sample-shop/days/${DAY_BEFORE}`, handler),
    ];
    const sessionLogs = () =>
      filesIn(dirs.sessions).filter((path) => path.endsWith(".jsonl"));

    it("바뀌지 않은 세션 파일을 열지 않고 같은 답을 낸다", async () => {
      const first = playbackWith();
      await first.readAhead();
      const before = await answersOf(first.handle);
      for (const file of sessionLogs()) chmodSync(file, 0o000);

      const second = playbackWith();
      await second.readAhead();
      expect(await answersOf(second.handle)).toEqual(before);
    });

    it("그 사이에 붙은 줄의 행동이 들고, 색인을 지우고 다시 만든 답과 같다", async () => {
      const before = playbackWith();
      await before.readAhead();
      const { actions } = await dayOf(SHOP_DAY, before.handle);
      appendFileSync(
        sessionFile("sample-shop", "day-0004"),
        `${toolUse({
          sessionId: "day-0004",
          cwd: join(dir, "repos", "sample-shop"),
          call: "toolu_added",
          timestamp: new Date(2026, 11, 19, 23).toISOString(),
        })}\n`,
      );

      const grown = playbackWith();
      await grown.readAhead();
      const grownAnswers = await answersOf(grown.handle);
      const grownDay = await dayOf(SHOP_DAY, grown.handle);
      expect(grownDay.actions.map(({ call }) => call)).toContain("toolu_added");
      expect(grownDay.actions).toHaveLength(actions.length + 1);

      const rebuilt = playbackWith({ dataDir: join(dir, "data-again") });
      await rebuilt.readAhead();
      expect(await answersOf(rebuilt.handle)).toEqual(grownAnswers);
    });

    it("그 사이에 지운 세션 파일의 행동은 빠진다", async () => {
      await playbackWith().readAhead();
      rmSync(sessionFile("sample-shop", "day-0004"));

      const { handle, readAhead } = playbackWith();
      await readAhead();
      const calls = (await dayOf(SHOP_DAY, handle)).actions.map(
        ({ call }) => call,
      );
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.filter((call) => call.includes("day-0004"))).toEqual([]);
    });
  });

  context("전체 색인을 만드는 중인 경우", () => {
    it("하루와 목록은 기다리지 않고 답하고, 날마다의 수는 0이 아니라 집계 중이고, 상태는 만드는 중이라고 낸다", async () => {
      const pipe = sessionFile("sample-notes", "slow").replace(
        "slow.jsonl",
        join("day-0009", "subagents", "agent-slow.jsonl"),
      );
      const owner = sessionFile("sample-notes", "day-0009");
      const release = holdIndexing(pipe);
      writeFileSync(
        owner,
        `${toolUse({
          sessionId: "day-0009",
          cwd: join(dir, "repos", "sample-notes"),
          call: "toolu_day-0009_1_1",
          timestamp: new Date(2026, 11, 1, 9).toISOString(),
        })}\n`,
      );
      const old = new Date(2026, 11, 1, 10);
      utimesSync(owner, old, old);
      utimesSync(pipe, old, old);
      const { handle, readAhead } = playbackWith();
      const ahead = readAhead();

      const during = await Promise.race([
        Promise.all([
          dayOf(SHOP_DAY, handle),
          projectsOf(handle),
          ask<ActivityResponse>(
            `/api/projects/sample-shop/activity/${DAY}`,
            handle,
          ),
        ]).then(
          async (answers) => [...answers, await statusOf(handle)] as const,
        ),
        Bun.sleep(3000).then(() => null),
      ]);
      await release();
      await ahead;

      const [day, projects, activity, status] = during ?? [];
      expect(day?.actions.length).toBeGreaterThan(0);
      expect(projects).toHaveLength(2);
      expect(activity?.body.firstDay).toBeNull();
      expect(activity?.body.days.at(-1)).toEqual({
        day: DAY,
        actions: { none: "counting" },
        blocks: { none: "counting" },
      });
      expect(status).toMatchObject({
        reading: true,
        index: {
          state: "building",
          problem: null,
          projects: ["sample-notes", "sample-shop"],
        },
      });
      const files = filesIn(dirs.sessions).filter((path) =>
        path.endsWith(".jsonl"),
      );
      expect(await statusOf(handle)).toMatchObject({
        reading: false,
        index: {
          state: "ready",
          // 만드는 동안 지운 파일 하나까지 센 수다.
          readFiles: files.length + 1,
          totalFiles: files.length + 1,
          problem: null,
        },
      });
    });
  });

  context("자료 폴더가 레포나 워크트리 안인 경우", () => {
    it("까닭을 내고, 아무것도 쓰지 않고, 하루는 그대로 답한다", async () => {
      const worktree = join(dir, "worktree");
      mkdirSync(worktree);
      writeFileSync(
        join(worktree, ".git"),
        `gitdir: ${join(dir, "repos", "sample-shop", ".git", "worktrees", "w")}\n`,
      );
      const expected = await dayOf(SHOP_DAY);
      for (const root of [join(dir, "repos", "sample-shop"), worktree]) {
        const dataDir = join(root, "data");
        mkdirSync(dataDir);
        copyFileSync(
          projectListFileOf(join(dir, "data")),
          projectListFileOf(dataDir),
        );
        const { handle, readAhead } = playbackWith({ dataDir });
        await readAhead();
        const { folders, index } = await statusOf(handle);

        expect(index).toMatchObject({ state: "ready", problem: "inside-repo" });
        expect(folders.find(({ key }) => key === "data")?.state).toBe(
          "inside-repo",
        );
        expect(await dayOf(SHOP_DAY, handle)).toEqual(expected);
        expect(readdirSync(dataDir)).toEqual(["projects.json"]);
      }
    });
  });
});

describe("바뀐 알림 경로", () => {
  /** 다음 확인까지의 기다림을 테스트가 끝낸다. */
  const steppedClock = () => {
    const waiting: (() => void)[] = [];
    const wait = () =>
      new Promise<void>((done) => {
        waiting.push(done);
      });
    const step = async () => {
      while (waiting.length === 0) await Bun.sleep(1);
      waiting.shift()?.();
    };
    /** 견줄 값을 보았거나 한 번의 확인이 끝났다. */
    const rest = async () => {
      while (waiting.length === 0) await Bun.sleep(1);
    };

    return { wait, step, rest, waiting };
  };
  const listen = async (handler: ReturnType<typeof handlerWith>) => {
    const response = await handler(
      new Request("http://127.0.0.1:4310/api/events"),
    );
    if (!response?.body) throw new Error("흐르는 답이 아니다");
    const body: ReadableStream<Uint8Array> = response.body;
    const reader = body.getReader();
    const decoder = new TextDecoder();
    const read = async () => decoder.decode((await reader.read()).value);
    expect(await read()).toMatch(/^:.*\n\n$/);

    return { headers: response.headers, read, stop: () => reader.cancel() };
  };
  const eventIn = (text: string) => {
    const [, data] = /^event: change\ndata: (.+)\n\n$/.exec(text) ?? [];
    if (data === undefined) throw new Error("알림의 꼴이 아니다");

    return JSON.parse(data) as ChangeEvent;
  };
  const projectsIn = (text: string) => {
    const { projects, listChanged } = eventIn(text);
    expect(listChanged).toBe(false);

    return projects.toSorted();
  };
  const BOTH = ["sample-notes", "sample-shop"];
  const newCall = (session: string, repo: string) =>
    `${toolUse({
      sessionId: session,
      cwd: join(dir, "repos", repo),
      call: `toolu_added_${session}`,
      timestamp: new Date(2026, 11, 19, 23).toISOString(),
    })}\n`;

  it("흐르는 답이고 저장하지 말라고 한다", async () => {
    const { headers, stop } = await listen(
      handlerWith({ wait: steppedClock().wait }),
    );

    expect(headers.get("content-type")).toContain("text/event-stream");
    expect(headers.get("cache-control")).toBe("no-store");
    await stop();
  });

  context("세션 파일에 행동이 붙은 경우", () => {
    it("그 프로젝트를 알리고, 다시 부른 하루에 그 행동이 든다", async () => {
      const { wait, step, rest } = steppedClock();
      const handler = handlerWith({ wait });
      const { read, stop } = await listen(handler);
      await rest();
      appendFileSync(
        sessionFile("sample-shop", "day-0004"),
        newCall("day-0004", "sample-shop"),
      );
      await step();

      expect(projectsIn(await read())).toEqual(["sample-shop"]);
      expect(
        (await dayOf(SHOP_DAY, handler)).actions.map(({ call }) => call),
      ).toContain("toolu_added_day-0004");
      await stop();
    });
  });

  context("맡긴 에이전트의 폴더가 뒤에 생긴 경우", () => {
    it("생기기 전에는 보내지 않고, 생긴 뒤에 알린다", async () => {
      const { wait, step, rest } = steppedClock();
      const { read, stop } = await listen(handlerWith({ wait }));
      await step();
      await rest();
      const folder = join(
        dirs.sessions,
        "sample-notes",
        "day-0005",
        "subagents",
      );
      mkdirSync(folder, { recursive: true });
      writeFileSync(
        join(folder, "agent-late.jsonl"),
        newCall("day-0005", "sample-notes"),
      );
      await step();

      expect(projectsIn(await read())).toEqual(["sample-notes"]);
      await stop();
    });
  });

  context("훅 · 규칙 · 작업 기록에 줄이 붙은 경우", () => {
    it("그 세션의 프로젝트를 알리고, 세션을 모르거나 작업 기록이면 모든 프로젝트를 알린다", async () => {
      const { wait, step, rest } = steppedClock();
      const { read, stop } = await listen(handlerWith({ wait }));
      const [hookFile = ""] = filesIn(dirs.hookLog);
      const [ruleFile = ""] = filesIn(dirs.ruleLog);
      const heardAfter = async (file: string, line: string) => {
        await rest();
        appendFileSync(file, `${line}\n`);
        await step();

        return projectsIn(await read());
      };

      expect(
        await heardAfter(hookFile, hookLine({ session: "day-0005" })),
      ).toEqual(["sample-notes"]);
      expect(
        await heardAfter(ruleFile, denyLine({ session: "day-0004" })),
      ).toEqual(["sample-shop"]);
      expect(
        await heardAfter(hookFile, hookLine({ session: "nobody" })),
      ).toEqual(BOTH);
      expect(await heardAfter(dirs.workLog, trackLine())).toEqual(BOTH);
      await stop();
    });
  });

  context("전체 색인을 다 만든 경우", () => {
    it("모든 프로젝트를 알린다", async () => {
      const { handle, readAhead } = playbackWith({ wait: steppedClock().wait });
      const { read, stop } = await listen(handle);
      await readAhead();

      expect(projectsIn(await read())).toEqual(BOTH);
      await stop();
    });
  });

  /** 색인을 다 맞춘 서버를 듣는다. 그 뒤의 알림은 바뀐 것 때문이다. */
  const listenSettled = async (names: string[]) => {
    await addProjects(settingsWith(), names);
    const { wait, step, rest } = steppedClock();
    const { handle, readAhead } = playbackWith({ wait });
    await readAhead();
    const { read, stop } = await listen(handle);
    await rest();
    /** 목록이 바뀐 뒤 색인을 맞춘 알림이 앞이나 뒤에 섞일 수 있다. */
    const readListChange = async (): Promise<ChangeEvent> => {
      const event = eventIn(await read());

      return event.listChanged ? event : readListChange();
    };

    return { step, rest, read, stop, readAhead, readListChange };
  };

  context("추가한 프로젝트의 목록이 바뀐 경우", () => {
    it("목록이 바뀌었다고, 바뀐 뒤에 추가되어 있는 것과 같이 알린다", async () => {
      const { step, rest, stop, readListChange } = await listenSettled(BOTH);
      await dropProject("sample-shop");
      await step();
      expect(await readListChange()).toEqual({
        projects: ["sample-notes"],
        listChanged: true,
      });

      await rest();
      await dropProject("sample-notes");
      await step();
      expect(await readListChange()).toEqual({
        projects: [],
        listChanged: true,
      });
      await stop();
    });

    it("새로 추가한 프로젝트의 바뀜도 그 뒤로 알린다", async () => {
      const { step, rest, read, stop, readAhead, readListChange } =
        await listenSettled(["sample-notes"]);
      await addProjects(settingsWith(), ["sample-shop"]);
      await step();
      const { projects } = await readListChange();
      expect(projects.toSorted()).toEqual(BOTH);

      await rest();
      await readAhead();
      appendFileSync(
        sessionFile("sample-shop", "day-0004"),
        newCall("day-0004", "sample-shop"),
      );
      await step();
      const readUntilOne = async (): Promise<string[]> => {
        const found = projectsIn(await read());

        return found.length === 1 ? found : readUntilOne();
      };
      expect(await readUntilOne()).toEqual(["sample-shop"]);
      await stop();
    });
  });

  context("목록 파일이 깨진 경우", () => {
    it("화면이 까닭을 다시 받도록 목록이 바뀌었다고 알린다", async () => {
      const { step, stop, readListChange } = await listenSettled(BOTH);
      writeFileSync(projectListFileOf(join(dir, "data")), "{");
      await step();

      expect(await readListChange()).toEqual({
        projects: [],
        listChanged: true,
      });
      await stop();
    });
  });

  context("추가하지 않은 프로젝트의 세션만 바뀐 경우", () => {
    it("알리지 않는다", async () => {
      const { step, rest, read, stop } = await listenSettled(["sample-notes"]);
      let heard = 0;
      const next = read().then((text) => {
        heard += 1;

        return text;
      });
      appendFileSync(
        sessionFile("sample-shop", "day-0004"),
        newCall("day-0004", "sample-shop"),
      );
      await step();
      await rest();
      await Bun.sleep(0);
      expect(heard).toBe(0);

      appendFileSync(
        sessionFile("sample-notes", "day-0005"),
        newCall("day-0005", "sample-notes"),
      );
      await step();
      expect(projectsIn(await next)).toEqual(["sample-notes"]);
      await stop();
    });
  });

  context("화면이 떠난 경우", () => {
    it("더 보지 않는다", async () => {
      const clock = steppedClock();
      const { stop } = await listen(handlerWith({ wait: clock.wait }));
      await clock.rest();
      await stop();
      await clock.step();
      await Bun.sleep(30);

      expect(clock.waiting).toEqual([]);
    });
  });

  context("실제 서버에서 바뀐 것이 없는 경우", () => {
    it("바로 이어진다", async () => {
      const server = startServer({
        port: 0,
        handle: handlerWith({ wait: steppedClock().wait }),
      });
      try {
        const response = await fetch(new URL("/api/events", server.url), {
          signal: AbortSignal.timeout(2000),
        });
        const body: ReadableStream<Uint8Array> | null = response.body;
        const first = await body?.getReader().read();

        expect(response.status).toBe(200);
        expect(new TextDecoder().decode(first?.value)).toMatch(/^:/);
      } finally {
        await server.stop(true);
      }
    });
  });
});

describe("하네스 기록의 판 번호", () => {
  const recordsOf = async (harnessDir: string | null) =>
    (await ask<StatusResponse>("/api/status", handlerWith({ harnessDir }))).body
      .records;
  const harnessWith = (text: string) => {
    const harness = join(dir, "harness");
    mkdirSync(harness, { recursive: true });
    writeFileSync(join(harness, "records.json"), text);

    return harness;
  };

  context("설치된 하네스가 아는 판보다 높은 경우", () => {
    it("두 번호를 낸다", async () => {
      expect(await recordsOf(harnessWith('{"version":9}'))).toEqual({
        known: 3,
        found: 9,
      });
    });
  });

  context("설정이 비었거나 파일이 없거나 번호를 읽을 수 없는 경우", () => {
    it("찾은 번호를 비워 낸다", async () => {
      const unknown = { known: 3, found: null };

      expect(await recordsOf(null)).toEqual(unknown);
      expect(await recordsOf(join(dir, "nowhere"))).toEqual(unknown);
      expect(await recordsOf(harnessWith("{"))).toEqual(unknown);
      expect(await recordsOf(harnessWith('{"version":"셋"}'))).toEqual(unknown);
    });
  });
});

describe("서버 로그", () => {
  it("경로의 꼴만 쓰고 프로젝트 이름과 날을 쓰지 않는다", async () => {
    await projectsOf();
    await dayOf(SHOP_DAY);
    const logged = JSON.stringify(log.mock.calls);

    expect(logged).toContain("/api/projects ");
    expect(logged).toContain("/api/projects/:project/days/:day");
    expect(logged).not.toContain("sample-shop");
    expect(logged).not.toContain(DAY);
  });
});

describe("기간 경로", () => {
  const periodOf = async (path: string) =>
    (await ask<PeriodResponse>(`/api/projects/sample-shop/periods/${path}`))
      .body;
  const sizeOf = (runs: BlockRun[]) =>
    runs.reduce((sum, { blocks }) => sum + blocks.length, 0);

  it("하루의 기간은 그날의 답과 행동 · 막음 · 지시 · 위반의 수가 같다", async () => {
    const day = await dayOf(SHOP_DAY);
    const { works, base, unknownViolations } = await periodOf(`1/${DAY}`);
    const total = (own: number[]) => own.reduce((sum, one) => sum + one, 0);
    const workKeys = new Set(works.map(({ key }) => key));

    expect(total(works.map(({ actions }) => actions)) + base.actions).toBe(
      day.actions.length,
    );
    expect(
      total(works.map(({ runs }) => sizeOf(runs))) + sizeOf(base.runs),
    ).toBe(total(day.actions.map(({ blocks }) => blocks.length)));
    expect(total(works.map(({ instructions }) => instructions))).toBe(
      day.instructions.filter(({ work }) => workKeys.has(work)).length,
    );
    expect(
      total(works.map(({ violations }) => violations.length)) +
        base.violations.length +
        unknownViolations.length,
    ).toBe(day.violations.length);
    expect(
      works.filter(({ drifted }) => drifted).map(({ key }) => key),
    ).toEqual(
      day.works
        .filter(({ kind, drifted }) => kind === "work" && drifted)
        .map(({ key }) => key),
    );
  });

  it("이레의 기간은 앞날에 한 행동도 센다", async () => {
    const actionsOf = ({ works, base }: PeriodResponse) =>
      works.reduce((sum, { actions }) => sum + actions, base.actions);
    const [one, before, seven] = await Promise.all([
      periodOf(`1/${DAY}`),
      periodOf(`1/${DAY_BEFORE}`),
      periodOf(`7/${DAY}`),
    ]);

    expect(actionsOf(before)).toBeGreaterThan(0);
    expect(actionsOf(seven)).toBeGreaterThanOrEqual(
      actionsOf(one) + actionsOf(before),
    );
  });

  it("서버 로그에 프로젝트와 작업의 이름을 쓰지 않는다", async () => {
    await periodOf(`7/${DAY}`);
    const logged = JSON.stringify(log.mock.calls);

    expect(logged).toContain("/api/projects/:project/periods/:days/:lastDay");
    expect(logged).not.toContain("sample-shop");
    expect(logged).not.toContain("cart-total");
  });

  context("기간이나 날의 꼴이 틀리거나 프로젝트를 모르는 경우", () => {
    it("까닭을 갈라 답한다", async () => {
      const shop = "/api/projects/sample-shop/periods";
      const answers = await Promise.all(
        [
          `${shop}/2/${DAY}`,
          `${shop}/7/2026-13-01`,
          `/api/projects/missing/periods/7/${DAY}`,
        ].map((path) => ask<ApiError>(path)),
      );

      expect(answers).toEqual([
        { status: 400, body: { error: "bad-request" } },
        { status: 400, body: { error: "bad-request" } },
        { status: 404, body: { error: "not-found" } },
      ]);
    });
  });
});

describe("프로젝트마다의 기간 기록", () => {
  const readRanges = async (project: string | null, settings?: Settings) => {
    const deps = settingsWith(settings);
    const index = await openSessionIndex({ ...deps, repoRoots: [] });

    await addProjects(deps, ["sample-shop", "sample-notes"]);
    const logs = await createRecordReader({
      ...deps,
      index,
      projectList: createProjectList(deps.config.dataDir),
    })();
    if (typeof logs === "string") return logs;
    const found = await createDayReader({ ...deps, index }).readRangesWith(
      logs,
      {
        project,
        range: dayRangeOf(DAY),
        blocks: gatherBlocks({
          denies: logs.ruleLog.denies,
          hookLines: logs.hookLog.lines,
          results: [],
        }),
        matched: new Set(),
      },
    );

    return typeof found === "string" ? found : found.ranges;
  };
  const driftsOf = async (project: string | null) => {
    const ranges = await readRanges(project);
    if (typeof ranges === "string") throw new Error(ranges);

    return ranges.map((range) => ({
      project: range.project,
      drifts: Object.fromEntries(
        gatherHookDrift(range.read).map(({ hook, drifted, seen }) => [
          hook,
          [drifted.size, seen.size],
        ]),
      ),
    }));
  };
  const SHOP = {
    project: "sample-shop",
    drifts: {
      "sample-guard": [0, 3],
      "sample-name-guard": [1, 1],
      "sample-scope-guard": [0, 1],
    },
  };
  const NOTES = {
    project: "sample-notes",
    drifts: { "sample-guard": [0, 1] },
  };

  it("같은 트랙 이름의 작업이 두 프로젝트에 있어도 프로젝트마다 따로 낸다", async () => {
    expect(await driftsOf(null)).toEqual([NOTES, SHOP]);
  });

  context("프로젝트 하나를 고른 경우", () => {
    it("그 프로젝트만 낸다", async () => {
      expect(await driftsOf("sample-shop")).toEqual([SHOP]);
    });
  });

  context("프로젝트를 모르거나 세션 기록 폴더를 읽지 못하는 경우", () => {
    it("까닭을 낸다", async () => {
      expect(await readRanges("no-such-project")).toBe("not-found");
      expect(await readRanges(null, { sessionLogDir: null })).toBe(
        "unreadable",
      );
    });
  });
});
