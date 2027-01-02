import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  judgeLine,
  type JudgeLine,
  type RecordDirs,
  ruleFile,
  toolUse,
  userText,
  writeRecords,
} from "../fixtures/records.ts";
import type { RuleDetailResponse, RuleReasonsResponse } from "./contract.ts";
import { context } from "./test/bdd.ts";
import {
  addProjects,
  createPlaybackWithAll,
  settlePlaybacks,
} from "./test/playback.ts";

const NOW = new Date(2026, 11, 20, 12);
const REPO = "sample-repo";
const SESSION = "sess-judged";
const LAST_WEEK = "days=7&lastDay=2026-12-20";

let dir: string;
let dirs: RecordDirs;
let log: ReturnType<typeof spyOn<Console, "log">>;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "playback-reasons-"));
  log = spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(async () => {
  await settlePlaybacks();
  log.mockRestore();
  rmSync(dir, { recursive: true, force: true });
});

const violated = (over: Partial<JudgeLine> = {}) =>
  judgeLine({
    t: new Date(2026, 11, 18, 9).toISOString(),
    repo: REPO,
    session: SESSION,
    call: "judge-1",
    rule: "rule-a",
    result: "어김",
    where: "a.ts:1",
    ...over,
  });
const answered = (...lines: string[]) =>
  JSON.stringify({
    type: "assistant",
    timestamp: new Date(2026, 11, 18, 9).toISOString(),
    sessionId: SESSION,
    cwd: join(dir, "repos", REPO),
    message: {
      role: "assistant",
      content: [{ type: "text", text: lines.join("\n") }],
    },
  });
const write = (
  ruleLog: string[],
  subagents: { agent: string; lines: string[] }[],
) => {
  dirs = writeRecords(dir, {
    ruleLog,
    hookLog: [],
    sessions: [
      {
        project: REPO,
        session: SESSION,
        lines: [
          toolUse({
            sessionId: SESSION,
            cwd: join(dir, "repos", REPO),
            timestamp: new Date(2026, 11, 18, 8).toISOString(),
          }),
        ],
        subagents,
      },
    ],
    repos: [
      {
        repo: REPO,
        ruleFiles: [
          {
            name: "sample.md",
            text: ruleFile([{ id: "rule-a", strength: "must" }]),
          },
        ],
      },
    ],
  });
};

const settings = () => ({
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
const ask = async (path: string) => {
  const { handle } = createPlaybackWithAll(settings());
  const response = await handle(new Request(`http://127.0.0.1:4310${path}`));
  if (response === null) throw new Error("앱이 맡지 않은 경로다");

  return response;
};
const askReasons = (query = LAST_WEEK) =>
  ask(`/api/rules/rule/rule-a/reasons?${query}`);
const reasons = async (query?: string) =>
  ((await (await askReasons(query)).json()) as RuleReasonsResponse).reasons;

describe("규칙을 위반한 까닭의 경로", () => {
  context(
    "한 판정이 자리 둘을 위반했고 다른 판정은 대화 기록이 없는 경우",
    () => {
      beforeEach(() => {
        write(
          [
            violated(),
            violated({ where: "b.ts:2" }),
            violated({ call: "judge-gone", where: "c.ts:3" }),
          ],
          [
            {
              agent: "judge-1",
              lines: [
                answered(
                  "어김 | rule-a | a.ts:1 | 첫 자리의 까닭",
                  "지킴 | rule-b",
                  "어김 | rule-a | b.ts:2 | 둘째 | 자리의 까닭",
                ),
              ],
            },
          ],
        );
      });

      it("기록이 있는 자리의 까닭만 글자 그대로 낸다", async () => {
        expect(await reasons()).toEqual([
          { call: "judge-1", place: "a.ts:1", reason: "첫 자리의 까닭" },
          { call: "judge-1", place: "b.ts:2", reason: "둘째 | 자리의 까닭" },
        ]);
      });

      it("상세의 판정을 부른 번호로 까닭을 맞출 수 있다", async () => {
        const response = await ask(`/api/rules/rule/rule-a?${LAST_WEEK}`);
        const { verdicts } = (await response.json()) as RuleDetailResponse;

        expect(
          verdicts
            ?.map(({ call, places }) => [call, places])
            .toSorted(([a], [b]) => String(a).localeCompare(String(b))),
        ).toEqual([
          ["judge-1", ["a.ts:1", "b.ts:2"]],
          ["judge-gone", ["c.ts:3"]],
        ]);
      });

      it("저장하지 말라는 머리말을 붙인다", async () => {
        expect((await askReasons()).headers.get("cache-control")).toBe(
          "no-store",
        );
      });

      it("까닭을 색인과 로그에 남기지 않는다", async () => {
        expect(await reasons()).toHaveLength(2);

        const data = join(dir, "data");
        const kept = readdirSync(data, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => readFileSync(join(entry.parentPath, entry.name)));
        expect(kept.length).toBeGreaterThan(0);
        expect(kept.some((bytes) => bytes.includes("자리의 까닭"))).toBe(false);
        expect(JSON.stringify(log.mock.calls)).not.toContain("자리의 까닭");
      });
    },
  );

  context("프로젝트 둘이 같은 규칙을 위반했고 하나만 추가한 경우", () => {
    it("추가한 프로젝트의 까닭만 낸다", async () => {
      const OTHER = "other-repo";
      const partOf = (repo: string, session: string, call: string) => ({
        project: repo,
        session,
        lines: [
          userText({ sessionId: session, cwd: join(dir, "repos", repo) }),
        ],
        subagents: [
          {
            agent: call,
            lines: [answered(`어김 | rule-a | a.ts:1 | ${repo}의 까닭`)],
          },
        ],
      });
      dirs = writeRecords(dir, {
        ruleLog: [
          violated(),
          violated({ repo: OTHER, session: "sess-other", call: "judge-2" }),
        ],
        hookLog: [],
        sessions: [
          partOf(REPO, SESSION, "judge-1"),
          partOf(OTHER, "sess-other", "judge-2"),
        ],
        repos: [REPO, OTHER].map((repo) => ({
          repo,
          ruleFiles: [
            {
              name: "sample.md",
              text: ruleFile([{ id: "rule-a", strength: "must" }]),
            },
          ],
        })),
      });
      await addProjects(settings(), [REPO]);

      expect(await reasons()).toEqual([
        { call: "judge-1", place: "a.ts:1", reason: `${REPO}의 까닭` },
      ]);
    });
  });

  context("에이전트가 답을 고쳐 다시 쓴 경우", () => {
    it("마지막 답의 까닭을 낸다", async () => {
      write(
        [violated()],
        [
          {
            agent: "judge-1",
            lines: [
              answered("어김 | rule-a | a.ts:1 | 먼저 쓴 까닭"),
              answered("어김 | rule-a | a.ts:1 | 고쳐 쓴 까닭"),
            ],
          },
        ],
      );

      expect((await reasons()).map(({ reason }) => reason)).toEqual([
        "고쳐 쓴 까닭",
      ]);
    });
  });

  context("까닭의 꼴인 줄이 에이전트에게 준 글에만 있는 경우", () => {
    it("까닭으로 내지 않는다", async () => {
      write(
        [violated()],
        [
          {
            agent: "judge-1",
            lines: [
              userText({
                sessionId: SESSION,
                content: "어김 | rule-a | a.ts:1 | 보기로 준 글",
              }),
              answered("다 봤다"),
            ],
          },
        ],
      );

      expect(await reasons()).toEqual([]);
    });
  });

  context("대화 기록의 규칙이나 자리가 판정과 다른 경우", () => {
    it.each([
      ["자리", "어김 | rule-a | z.ts:9 | 다른 자리의 까닭"],
      ["규칙", "어김 | rule-b | a.ts:1 | 다른 규칙의 까닭"],
    ])("다른 것의 까닭을 대신 내지 않는다: %s", async (_, line) => {
      write([violated()], [{ agent: "judge-1", lines: [answered(line)] }]);

      expect(await reasons()).toEqual([]);
    });
  });

  context("자리를 적지 않은 위반인 경우", () => {
    it("빈 자리에 까닭을 붙여 낸다", async () => {
      write(
        [violated({ where: "" })],
        [
          {
            agent: "judge-1",
            lines: [answered("어김 | rule-a |  | 자리 없는 까닭")],
          },
        ],
      );

      expect(await reasons()).toEqual([
        { call: "judge-1", place: "", reason: "자리 없는 까닭" },
      ]);
    });
  });

  context("위반이 고른 기간의 앞에 있는 경우", () => {
    it("내지 않는다", async () => {
      write(
        [violated({ t: new Date(2026, 11, 5, 9).toISOString() })],
        [
          {
            agent: "judge-1",
            lines: [answered("어김 | rule-a | a.ts:1 | 지난 까닭")],
          },
        ],
      );

      expect(await reasons()).toEqual([]);
      expect(await reasons("days=30&lastDay=2026-12-20")).toHaveLength(1);
    });
  });

  context("판정을 부른 번호가 다른 폴더를 가리키는 경우", () => {
    it("그 파일을 읽지 않는다", async () => {
      write(
        [violated({ call: "x/../../outside" })],
        [
          {
            agent: "x/../../outside",
            lines: [answered("어김 | rule-a | a.ts:1 | 바깥의 글")],
          },
        ],
      );

      expect(await reasons()).toEqual([]);
    });
  });

  context("기간이 틀린 경우", () => {
    it("상세의 경로와 같은 오류를 낸다", async () => {
      write([violated()], []);
      const wrong = await askReasons("days=8&lastDay=2026-12-20");
      const same = await ask(
        "/api/rules/rule/rule-a?days=8&lastDay=2026-12-20",
      );

      expect(wrong.status).toBe(400);
      expect(await wrong.json()).toEqual(await same.json());
    });
  });
});
