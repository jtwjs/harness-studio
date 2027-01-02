import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import {
  appendFileSync,
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  hookLine,
  judgeLine,
  type JudgeLine,
  localSeconds,
  localSecondsWithOffset,
  type RecordDirs,
  type Records,
  ruleFile,
  toolUse,
  trackLine,
  writeRecords,
} from "../fixtures/records.ts";
import type {
  ApiError,
  DashboardProject,
  DashboardResponse,
  PeriodResponse,
} from "./contract.ts";
import { context } from "./test/bdd.ts";
import {
  addProjects,
  createPlaybackWithAll,
  holdIndexing,
  settlePlaybacks,
} from "./test/playback.ts";

const NOW = new Date(2026, 11, 20, 12);
const SHOP = "sample-shop";
const NOTES = "sample-notes";

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;

const timeAt = (day: number, hour = 9) => new Date(2026, 11, day, hour);

let nth = 0;
const callIn = (
  project: string,
  session: string,
  at: Date,
  gitBranch = "feature/cart",
) => {
  nth += 1;

  return toolUse({
    sessionId: session,
    cwd: join(dir, "repos", project),
    call: `toolu_${nth}`,
    message: `msg_${nth}`,
    timestamp: at.toISOString(),
    gitBranch,
  });
};
const judgedIn = (
  session: string,
  rule: string,
  result: JudgeLine["result"],
  at = timeAt(18),
) => {
  nth += 1;

  return judgeLine({
    t: localSecondsWithOffset(at),
    session,
    rule,
    result,
    nth,
  });
};

const write = (records: Omit<Partial<Records>, "repos">) => {
  const rules = ruleFile([
    { id: "rule-both", strength: "must" },
    { id: "rule-quiet", strength: "recommended" },
  ]);
  dirs = writeRecords(dir, {
    ruleLog: [],
    hookLog: [],
    sessions: [],
    ...records,
    repos: [SHOP, NOTES].map((repo) => ({
      repo,
      ruleFiles: [{ name: "sample.md", text: rules }],
    })),
  });
  for (const repo of [SHOP, NOTES]) {
    const clone = join(dirs.repos, repo);
    mkdirSync(join(clone, ".git"), { recursive: true });
    writeFileSync(join(clone, ".claude", "harness.json"), "{}");
  }
};

const sessionFile = (project: string, session: string) =>
  join(dirs.sessions, project, `${session}.jsonl`);

const deps = () => ({
  config: {
    ruleLogDir: dirs.ruleLog,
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

const ask = async <Body = DashboardResponse>(
  query = "",
  { handle } = createPlaybackWithAll(deps()),
) => {
  const response = await handle(
    new Request(`http://127.0.0.1:4310/api/dashboard${query}`),
  );
  if (response === null) throw new Error("앱이 맡지 않은 경로다");

  return { status: response.status, body: (await response.json()) as Body };
};
const askReady = async (query = "") => {
  const playback = createPlaybackWithAll(deps());
  await playback.readAhead();

  return (await ask(query, playback)).body;
};
const projectIn = ({ projects }: DashboardResponse, key: string) => {
  const project = projects.find((each) => each.key === key);
  if (!project) throw new Error(`${key}가 답에 없다`);

  return project;
};
const countedIn = ({ actions }: DashboardProject) => {
  if ("none" in actions) throw new Error(`수가 없다: ${actions.none}`);

  return actions;
};
const sum = (counts: number[]) =>
  counts.reduce((total, count) => total + count, 0);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-dashboard-"));
  nth = 0;
  log = spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(async () => {
  await settlePlaybacks();
  log.mockRestore();
  rmSync(dir, { recursive: true, force: true });
});

describe("GET /api/dashboard의 행동", () => {
  it("나란히 일한 에이전트의 행동까지 날마다 세고, 활동한 날에 넣는다", async () => {
    write({
      sessions: [
        {
          project: SHOP,
          session: "shop-0001",
          lines: [
            callIn(SHOP, "shop-0001", timeAt(17)),
            ...[9, 10, 11].map((hour) =>
              callIn(SHOP, "shop-0001", timeAt(19, hour)),
            ),
          ],
          subagents: [
            {
              agent: "a",
              lines: [
                callIn(SHOP, "shop-0001", timeAt(18)),
                callIn(SHOP, "shop-0001", timeAt(19, 9)),
                callIn(SHOP, "shop-0001", timeAt(19, 10)),
              ],
            },
          ],
        },
      ],
    });

    const body = await askReady();

    expect(countedIn(projectIn(body, SHOP)).activeDays).toBe(3);
    expect(body.totals.bars).toEqual([0, 0, 0, 1, 1, 5, 0]);
    expect(body).toMatchObject({
      days: 7,
      firstDay: "2026-12-14",
      lastDay: "2026-12-20",
      firstActionAt: timeAt(17).toISOString(),
      firstVerdictAt: null,
      slotsPerBar: 24,
    });
  });

  it("고른 기간의 행동만 막대에 더한다", async () => {
    write({
      sessions: [SHOP, NOTES].map((project) => ({
        project,
        session: `${project}-1`,
        lines: [1, 15, 20].map((day) =>
          callIn(project, `${project}-1`, timeAt(day)),
        ),
      })),
    });

    for (const [days, actions] of [
      [1, 2],
      [7, 4],
      [30, 6],
    ] as const) {
      const body = await askReady(`?days=${days}`);
      if (!Array.isArray(body.totals.bars)) throw new Error("막대가 없다");

      expect(sum(body.totals.bars)).toBe(actions);
    }
  });

  it("브랜치마다 작업 하나로 세고, 기준 브랜치와 브랜치가 없는 세션은 따로 센다", async () => {
    write({
      sessions: [
        {
          project: SHOP,
          session: "shop-0001",
          lines: [
            callIn(SHOP, "shop-0001", timeAt(17), "feature/cart"),
            callIn(SHOP, "shop-0001", timeAt(17), "feature/search"),
            callIn(SHOP, "shop-0001", timeAt(18), "main"),
          ],
          subagents: [
            {
              agent: "a",
              lines: [callIn(SHOP, "shop-0001", timeAt(18), "main")],
            },
          ],
        },
        {
          project: SHOP,
          session: "shop-0002",
          lines: [callIn(SHOP, "shop-0002", timeAt(19), "main")],
        },
        ...["notes-0001", "notes-0002"].map((session) => ({
          project: NOTES,
          session,
          lines: [callIn(NOTES, session, timeAt(19), "HEAD")],
        })),
      ],
    });

    const body = await askReady();

    expect(countedIn(projectIn(body, SHOP))).toMatchObject({
      works: 2,
      sessions: 2,
      lastWork: { kind: "base" },
      lastDay: "2026-12-19",
    });
    expect(countedIn(projectIn(body, NOTES))).toMatchObject({
      works: 0,
      sessions: 2,
      lastWork: { kind: "no-branch" },
    });
  });

  context("갈래 브랜치의 앞 이름이 고른 기간 밖에만 있는 경우", () => {
    it("앞 이름의 작업 하나로 센다", async () => {
      write({
        sessions: [
          {
            project: SHOP,
            session: "shop-0001",
            lines: [
              callIn(SHOP, "shop-0001", timeAt(2), "feature/cart"),
              callIn(SHOP, "shop-0001", timeAt(18), "feature/cart--api"),
              callIn(SHOP, "shop-0001", timeAt(19), "feature/cart--web"),
            ],
          },
        ],
      });

      expect(countedIn(projectIn(await askReady(), SHOP))).toMatchObject({
        works: 1,
        lastWork: { kind: "work", name: "feature/cart" },
      });
    });
  });

  context("두 프로젝트의 세션이 같은 행동을 가진 경우", () => {
    it("두 프로젝트에서 저마다 센다", async () => {
      const line = callIn(SHOP, "shop-0001", timeAt(19));
      write({
        sessions: [
          { project: SHOP, session: "shop-0001", lines: [line] },
          {
            project: NOTES,
            session: "notes-0001",
            lines: [
              line
                .replaceAll("shop-0001", "notes-0001")
                .replaceAll(join("repos", SHOP), join("repos", NOTES)),
            ],
          },
        ],
      });

      const body = await askReady();

      for (const project of [SHOP, NOTES]) {
        expect(countedIn(projectIn(body, project))).toMatchObject({
          activeDays: 1,
          works: 1,
        });
      }
    });
  });

  context("고른 기간에 행동이 없는 프로젝트가 있는 경우", () => {
    it("기간 밖의 마지막 때를 내고, 늦게 행동한 프로젝트부터 놓는다", async () => {
      write({
        sessions: [
          {
            project: NOTES,
            session: "notes-0001",
            lines: [callIn(NOTES, "notes-0001", timeAt(2))],
          },
          {
            project: SHOP,
            session: "shop-0001",
            lines: [callIn(SHOP, "shop-0001", timeAt(19))],
          },
        ],
      });
      utimesSync(sessionFile(NOTES, "notes-0001"), timeAt(2), timeAt(2));

      const body = await askReady();

      expect(body.projects.map(({ key }) => key)).toEqual([SHOP, NOTES]);
      expect(projectIn(body, NOTES)).toMatchObject({
        lastActionAt: { value: timeAt(2).toISOString() },
        actions: { none: "no-record" },
      });
      expect(body.totals.worked).toEqual({ value: 1, added: 2, unread: 0 });
    });
  });
});

describe("카드의 작업과 [작업] 화면의 작업", () => {
  const TRACK = "cart-total";
  const TITLE = "장바구니 합계 고치기";
  const TRACKED = "shop-0001";
  const tracked = (day: number, branch: string) => {
    const at = timeAt(day);
    const line = callIn(SHOP, TRACKED, at, branch);

    return {
      line,
      hook: hookLine({
        at: localSeconds(at),
        repo: SHOP,
        session: TRACKED,
        call: `toolu_${nth}`,
        track: TRACK,
      }),
    };
  };

  beforeEach(() => {
    const cart = tracked(17, "feature/cart");
    const inBase = callIn(SHOP, "shop-0003", timeAt(15), "main");
    const delegating = callIn(SHOP, "shop-0005", timeAt(18), "HEAD");
    const delegatingCall = `toolu_${nth}`;
    const screen = tracked(19, "feature/cart-screen");
    write({
      hookLog: [cart.hook, screen.hook],
      workLog: [trackLine({ repo: SHOP, track: TRACK, title: TITLE })],
      sessions: [
        {
          project: SHOP,
          session: TRACKED,
          lines: [
            callIn(SHOP, TRACKED, timeAt(2), "feature/old"),
            cart.line,
            screen.line,
          ],
        },
        {
          project: SHOP,
          session: "shop-0002",
          lines: [callIn(SHOP, "shop-0002", timeAt(18), "feature/cart")],
        },
        { project: SHOP, session: "shop-0003", lines: [inBase] },
        {
          project: SHOP,
          session: "shop-0004",
          lines: [
            inBase.replaceAll("shop-0003", "shop-0004"),
            callIn(SHOP, "shop-0004", timeAt(18), "main"),
          ],
        },
        {
          project: SHOP,
          session: "shop-0005",
          lines: [delegating],
          subagents: [
            {
              agent: "a",
              toolUseId: delegatingCall,
              lines: [callIn(SHOP, "shop-0005", timeAt(18), "feature/helper")],
            },
          ],
        },
      ],
    });
  });

  it.each([
    [1, 1, 0],
    [7, 2, 2],
    [30, 3, 2],
  ])(
    "같은 기간이면 작업과 세션의 수가 같다: %i일",
    async (days, works, sessions) => {
      const playback = createPlaybackWithAll(deps());
      await playback.readAhead();
      const { body } = await ask(`?days=${days}&lastDay=2026-12-19`, playback);
      const response = await playback.handle(
        new Request(
          `http://127.0.0.1:4310/api/projects/${SHOP}/periods/${days}/2026-12-19`,
        ),
      );
      const period = (await response?.json()) as PeriodResponse;

      const card = countedIn(projectIn(body, SHOP));
      expect(card).toMatchObject({ works, sessions });
      expect({
        works: period.works.length,
        sessions: period.base.sessions,
      }).toEqual({ works, sessions });
      expect(card.lastWork).toEqual({ kind: "work", name: TITLE });
      expect(period.works.map(({ name }) => name)).toContain(TITLE);
    },
  );
});

describe("GET /api/dashboard의 판정", () => {
  const sessions = [
    [SHOP, "shop-0001"],
    [NOTES, "notes-0001"],
  ] as const;
  const writeJudged = (ruleLog: string[]) => {
    write({
      ruleLog,
      sessions: sessions.map(([project, session]) => ({
        project,
        session,
        lines: [callIn(project, session, timeAt(19))],
      })),
    });
  };

  it("고른 기간의 판정을 프로젝트마다와 모두 더해 내고, 가장 이른 판정의 때는 기간 밖에서도 찾는다", async () => {
    writeJudged([
      judgedIn("shop-0001", "rule-both", "지킴"),
      judgedIn("shop-0001", "rule-unlisted", "어김"),
      judgedIn("notes-0001", "rule-both", "지킴"),
      judgedIn("notes-0001", "rule-both", "어김", timeAt(2)),
    ]);

    const body = await askReady();

    expect(projectIn(body, SHOP).verdicts).toEqual({
      kept: 1,
      violated: 1,
      mostViolated: { rule: "rule-unlisted", violated: 1 },
    });
    expect(body.totals).toMatchObject({
      verdicts: { kept: 2, violated: 1, projects: 2 },
      judged: { value: 1, listed: 2 },
    });
    expect(body.firstVerdictAt).toBe(timeAt(2).toISOString());
  });

  context("하네스 설정이 없는 프로젝트가 있는 경우", () => {
    it("판정이 없으면 하네스 없음으로 낸다", async () => {
      writeJudged([judgedIn("shop-0001", "rule-both", "지킴")]);
      rmSync(join(dirs.repos, NOTES, ".claude", "harness.json"));

      expect(projectIn(await askReady(), NOTES).verdicts).toEqual({
        none: "no-harness",
      });
    });
  });

  context("고른 기간의 규칙 기록을 읽을 수 없는 경우", () => {
    it("모든 프로젝트와 합계의 판정만 못 읽음이고 행동은 그대로 낸다", async () => {
      writeJudged([judgedIn("shop-0001", "rule-both", "지킴")]);
      chmodSync(join(dirs.ruleLog, "2026-12.jsonl"), 0o000);

      const body = await askReady();

      for (const project of body.projects) {
        expect(project.verdicts).toEqual({ none: "unreadable" });
        expect(countedIn(project).activeDays).toBe(1);
      }
      expect(body.totals).toMatchObject({
        worked: { value: 2 },
        judged: { none: "unreadable" },
        verdicts: { none: "unreadable" },
      });
    });
  });

  context("한 프로젝트의 규칙 파일을 읽을 수 없는 경우", () => {
    it("판정된 규칙만 못 읽음이고 준수율은 그대로 낸다", async () => {
      writeJudged([judgedIn("shop-0001", "rule-both", "지킴")]);
      chmodSync(join(dirs.repos, SHOP, ".claude", "rules", "sample.md"), 0o000);

      expect((await askReady()).totals).toMatchObject({
        judged: { none: "unreadable" },
        verdicts: { kept: 1, violated: 0 },
      });
    });
  });

  context("규칙 폴더가 없는 프로젝트가 있는 경우", () => {
    it("나머지 프로젝트의 규칙으로 센다", async () => {
      writeJudged([judgedIn("shop-0001", "rule-both", "지킴")]);
      rmSync(join(dirs.repos, NOTES, ".claude", "rules"), { recursive: true });

      expect((await askReady()).totals.judged).toEqual({ value: 1, listed: 2 });
    });
  });
});

describe("GET /api/dashboard가 세지 못한 것", () => {
  const writeBoth = () => {
    write({
      ruleLog: [judgedIn("shop-0001", "rule-both", "지킴")],
      sessions: [
        {
          project: SHOP,
          session: "shop-0001",
          lines: [callIn(SHOP, "shop-0001", timeAt(19))],
        },
        {
          project: NOTES,
          session: "notes-0001",
          lines: [callIn(NOTES, "notes-0001", timeAt(18))],
        },
      ],
    });
  };

  context("한 프로젝트의 세션 파일을 읽을 수 없게 된 경우", () => {
    it("그 프로젝트만 못 읽은 수와 같이 못 읽음으로 내고 합계에서 뺀다", async () => {
      writeBoth();
      const playback = createPlaybackWithAll(deps());
      await playback.readAhead();
      const file = sessionFile(NOTES, "notes-0001");
      appendFileSync(file, `${callIn(NOTES, "notes-0001", timeAt(19))}\n`);
      chmodSync(file, 0o000);

      const { body } = await ask("", playback);

      expect(projectIn(body, NOTES).actions).toEqual({
        none: "unreadable",
        files: 1,
      });
      expect(countedIn(projectIn(body, SHOP)).activeDays).toBe(1);
      expect(body.totals.worked).toEqual({ value: 1, added: 2, unread: 1 });
    });
  });

  context("색인을 만드는 중인 경우", () => {
    it("행동은 모두 집계 중이고 판정은 수로 바로 답한다", async () => {
      writeBoth();
      const release = holdIndexing(
        sessionFile(NOTES, join("notes-0001", "subagents", "agent-slow")),
      );
      const playback = createPlaybackWithAll(deps());
      const ahead = playback.readAhead();

      const during = await Promise.race([
        ask("", playback),
        Bun.sleep(3000).then(() => null),
      ]);
      await release();
      await ahead;

      expect(during?.body.projects.map(({ actions }) => actions)).toEqual([
        { none: "counting" },
        { none: "counting" },
      ]);
      expect(during?.body).toMatchObject({
        firstActionAt: null,
        totals: {
          worked: { none: "counting" },
          bars: { none: "counting" },
          verdicts: { kept: 1, violated: 0, projects: 1 },
        },
      });
    });
  });

  context("추가하지 않은 프로젝트에 기록이 있는 경우", () => {
    it("어느 수에도 넣지 않는다", async () => {
      writeBoth();
      await addProjects(deps(), [NOTES]);

      const body = await askReady();

      expect(body.projects.map(({ key }) => key)).toEqual([NOTES]);
      expect(body.totals).toMatchObject({
        worked: { value: 1, added: 1, unread: 0 },
        verdicts: { none: "no-record" },
      });
      expect(JSON.stringify(body)).not.toContain(SHOP);
    });
  });
});

describe("GET /api/dashboard의 물음과 답", () => {
  beforeEach(() => {
    write({
      sessions: [
        {
          project: SHOP,
          session: "shop-0001",
          lines: [callIn(SHOP, "shop-0001", timeAt(19))],
        },
      ],
    });
  });

  it("묻지 않은 기간은 7일로, 묻지 않은 마지막 날은 오늘로 정한다", async () => {
    expect(await askReady("?days=1")).toMatchObject({
      days: 1,
      lastDay: "2026-12-20",
    });
    expect(await askReady("?lastDay=2026-12-19")).toMatchObject({
      days: 7,
      firstDay: "2026-12-13",
      lastDay: "2026-12-19",
    });
  });

  it.each(["?days=5", "?days=", "?lastDay=2026-13-40"])(
    "꼴이 틀린 물음은 거절한다: %s",
    async (query) => {
      expect(await ask<ApiError>(query)).toEqual({
        status: 400,
        body: { error: "bad-request" },
      });
    },
  );

  it("답에 폴더의 경로와 세션 번호를 싣지 않는다", async () => {
    const text = JSON.stringify(await askReady());

    expect(text).toContain(SHOP);
    expect(text).not.toContain(dir);
    expect(text).not.toContain("shop-0001");
  });

  context("세션 기록의 폴더를 읽을 수 없는 경우", () => {
    it("못 읽었다고 답한다", async () => {
      await addProjects(deps(), [SHOP]);
      chmodSync(dirs.sessions, 0o000);
      const answer = await ask<ApiError>();
      chmodSync(dirs.sessions, 0o755);

      expect(answer).toEqual({ status: 500, body: { error: "unreadable" } });
    });
  });
});
