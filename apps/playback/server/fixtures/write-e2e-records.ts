/** E2E의 서버가 읽을 기록이다. 모든 값은 지어낸 것이고, 프로젝트의 이름과 날은 E2E의 스펙이 읽는다. */
import { mkdirSync, rmSync, utimesSync } from "node:fs";
import { join, resolve } from "node:path";
import { toolResult, toolUse, userText, writeRecords } from "./records.ts";

const RECORDS_DIR = resolve(import.meta.dir, "../../web/e2e/.records");
const PROJECTS = [
  { name: "sample-shop", daysAgo: 0 },
  { name: "sample-notes", daysAgo: 1 },
  { name: "sample-old", daysAgo: 30 },
];
const ACTIONS = ["first", "second", "third"];
const SESSION_MS = 30 * 60_000;

/** 이른 것부터다. 자정 바로 뒤에 켜도 그날 안에 든다. */
const timesOn = (now: Date, daysAgo: number, count: number): Date[] => {
  const end = new Date(now);
  end.setDate(end.getDate() - daysAgo);
  const midnightMs = new Date(end).setHours(0, 0, 0, 0);
  const startMs = Math.max(midnightMs, end.getTime() - SESSION_MS);
  const stepMs = (end.getTime() - startMs) / count;

  return Array.from(
    { length: count },
    (_, index) => new Date(startMs + index * stepMs),
  );
};

const sessionLines = (session: string, cwd: string, times: Date[]) => {
  const line = { sessionId: session, cwd };
  const [typedAt, ...rest] = times.map((time) => time.toISOString());

  return [
    userText({ ...line, timestamp: typedAt }),
    ...ACTIONS.flatMap((action, index) => {
      const call = `toolu_${session}_${action}`;

      return [
        toolUse({
          ...line,
          timestamp: rest[index * 2],
          message: `msg_${session}_${action}`,
          call,
        }),
        toolResult({
          ...line,
          timestamp: rest[index * 2 + 1],
          call,
          failed: false,
        }),
      ];
    }),
  ];
};

/** 앞에 쓴 기록을 지우고 새로 쓴다. 레포가 임시 폴더에 있으면 모든 세션이 시험으로 빠진다. */
export const writeE2eRecords = (now: Date) => {
  rmSync(RECORDS_DIR, { recursive: true, force: true });

  const home = join(RECORDS_DIR, "home");
  const reposDir = join(RECORDS_DIR, "repos");
  for (const { name } of PROJECTS) {
    mkdirSync(join(reposDir, name, ".git"), { recursive: true });
  }
  mkdirSync(home, { recursive: true });

  const sessions = PROJECTS.map(({ name, daysAgo }) => ({
    name,
    session: `sess-${name}`,
    times: timesOn(now, daysAgo, 1 + ACTIONS.length * 2),
  }));
  const dirs = writeRecords(RECORDS_DIR, {
    ruleLog: [],
    hookLog: [],
    sessions: sessions.map(({ name, session, times }) => ({
      project: name,
      session,
      lines: sessionLines(session, join(reposDir, name), times),
    })),
    repos: [],
  });
  // 서버는 프로젝트의 마지막 날을 세션 파일을 고친 때로 정한다.
  for (const { name, session, times } of sessions) {
    const last = times.at(-1) ?? now;
    utimesSync(join(dirs.sessions, name, `${session}.jsonl`), last, last);
  }

  return { ...dirs, home };
};
