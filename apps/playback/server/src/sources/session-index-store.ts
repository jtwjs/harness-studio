import { Database, SQLiteError } from "bun:sqlite";
import { chmodSync, closeSync, mkdirSync, openSync, rmSync } from "node:fs";
import { join } from "node:path";
import { type Config, dataFolderState } from "../config.ts";
import type { MadeKey, StatusResponse } from "../contract.ts";
import type { BlockedBy } from "./blocked-by.ts";
import { fieldsOf, parseJson } from "./log-lines.ts";
import {
  factsFrom,
  type FirstFacts,
  type FoundFacts,
  type SessionEvent,
  type SessionEvents,
  sessionOf,
} from "./session-log.ts";

type Problem = StatusResponse["index"]["problem"];

/** 파일을 어디까지 어떻게 읽었는지다. */
export type FileStamp = {
  size: number;
  mtimeMs: number;
  readerVersion: number;
  /** 줄바꿈까지 다 읽은 마지막 줄의 끝이다. */
  end: number;
  /** `end` 바로 앞 바이트의 지문이다. */
  fingerprint: string;
};
export type PlacedEvent = {
  lineStart: number;
  nth: number;
  event: SessionEvent;
};
export type LineNote = {
  lineStart: number;
  kind: "broken" | "start-folder" | "first-typed";
  /** 시작 폴더나 지시문 파일의 이름이다. */
  value: string | null;
};
export type FileUpdate = {
  path: string;
  /** 읽기 앞에 본 값이다. 그 사이에 다른 서버가 고쳤는지 안다. */
  before: FileStamp | null;
  /** 이 자리부터의 줄을 갈아 넣는다. */
  from: number;
  stamp: FileStamp;
  events: PlacedEvent[];
  notes: LineNote[];
};

export type CallCount = {
  file: string;
  branch: string | null;
  /** 15분 묶음이 시작하는 때다. */
  atMs: number;
  lastMs: number;
  calls: number;
};
/** 행동 하나의 작업을 정하는 데 드는 칸이다. */
export type CallPlace = {
  file: string;
  call: string;
  branch: string | null;
  atMs: number;
};
export type LastEvent = {
  file: string;
  kind: SessionEvent["kind"];
  atMs: number;
};
/** 세션이 만든 PR 하나다. */
export type MadePr = {
  call: string;
  /** 부른 행동의 브랜치다. 그 행동이 색인에 없어도 `null`이다. */
  branch: string | null;
  pr: number;
};
type CallRange = { fromMs: number; toMs: number };

const INDEX_FILE = "session-index.sqlite";
const SIDE_FILES = [`${INDEX_FILE}-wal`, `${INDEX_FILE}-shm`];
const PRIVATE_FOLDER = 0o700;
const PRIVATE_FILE = 0o600;
/** 기다리는 동안 서버가 멈춰서 짧게 두고, 넘으면 비켜 주었다가 다시 한다. */
const LOCK_WAIT_MS = 100;
const LOCK_RETRY_MS = 50;
/** 시간대의 차이는 모두 15분의 배수라, 읽는 쪽이 제 시간대의 시간과 날로 다시 가를 수 있다. */
const COUNT_STEP_MS = 15 * 60 * 1000;

const SCHEMA = [
  `CREATE TABLE files (
    id INTEGER PRIMARY KEY,
    path TEXT NOT NULL UNIQUE,
    size INTEGER NOT NULL,
    mtime_ms REAL NOT NULL,
    reader_version INTEGER NOT NULL,
    end_at INTEGER NOT NULL,
    fingerprint TEXT NOT NULL
  ) STRICT`,
  `CREATE TABLE events (
    file INTEGER NOT NULL REFERENCES files (id) ON DELETE CASCADE,
    line_start INTEGER NOT NULL,
    nth INTEGER NOT NULL,
    kind TEXT NOT NULL,
    at_ms INTEGER NOT NULL,
    call TEXT,
    message TEXT,
    tool TEXT,
    target_name TEXT,
    made TEXT,
    made_pr INTEGER,
    failed INTEGER,
    user_decided INTEGER,
    blocked_by TEXT,
    background INTEGER,
    branch TEXT,
    folder TEXT,
    PRIMARY KEY (file, line_start, nth)
  ) STRICT, WITHOUT ROWID`,
  `CREATE INDEX calls_by_name ON events (call, at_ms) WHERE kind = 'call'`,
  `CREATE INDEX calls_by_time ON events (file, at_ms, call) WHERE kind = 'call'`,
  `CREATE INDEX blocked_results ON events (at_ms) WHERE blocked_by IS NOT NULL`,
  `CREATE INDEX made_prs ON events (file, at_ms, call, made_pr) WHERE made_pr IS NOT NULL`,
  `CREATE TABLE notes (
    file INTEGER NOT NULL REFERENCES files (id) ON DELETE CASCADE,
    line_start INTEGER NOT NULL,
    kind TEXT NOT NULL,
    value TEXT,
    PRIMARY KEY (file, line_start, kind)
  ) STRICT, WITHOUT ROWID`,
];
/** 표의 꼴을 고치면 저절로 달라진다. SQLite는 부호 있는 32비트로 담는다. */
const SCHEMA_VERSION = Bun.hash.crc32(SCHEMA.join(";")) | 0;

const MADE_KEYS: MadeKey[] = ["commit", "pr", "merge"];

const writeMade = (made: readonly MadeKey[]) => made.join(" ");

const readMade = (text: string): MadeKey[] =>
  text
    .split(" ")
    .flatMap((word) => MADE_KEYS.find((made) => made === word) ?? []);

const writeBlockedBy = (blockedBy: BlockedBy | null) =>
  blockedBy && JSON.stringify(blockedBy);

const readBlockedBy = (text: string): BlockedBy => {
  const { via, hook, from } = fieldsOf(parseJson(text)?.value);

  if (via === "outside" || via === "unknown") return { via };
  if (typeof hook === "string") {
    if (via === "name" || via === "text") return { via, hook };
    if (
      via === "file" &&
      (from === "harness" || from === "other-plugin" || from === "own")
    ) {
      return { via, hook, from };
    }
  }

  throw new Error("색인에 적힌 막음의 꼴을 모른다");
};

type PlaceColumns = { branch: string | null; folder: string | null };
type EventRow =
  | ({
      kind: "call";
      at_ms: number;
      call: string;
      message: string;
      tool: string;
      target_name: string | null;
      made: string;
    } & PlaceColumns)
  | {
      kind: "result";
      at_ms: number;
      call: string;
      made: string;
      made_pr: number | null;
      failed: number;
      user_decided: number;
      blocked_by: string | null;
      background: number;
    }
  | { kind: "background-end"; at_ms: number; call: string }
  | ({ kind: "user"; at_ms: number } & PlaceColumns);

const NO_COLUMNS = {
  call: null,
  message: null,
  tool: null,
  target_name: null,
  made: null,
  made_pr: null,
  failed: null,
  user_decided: null,
  blocked_by: null,
  background: null,
  branch: null,
  folder: null,
};

const rowOf = (event: SessionEvent): EventRow => {
  switch (event.kind) {
    case "call":
      return {
        kind: event.kind,
        at_ms: event.atMs,
        call: event.call,
        message: event.message,
        tool: event.tool,
        target_name: event.targetName,
        made: writeMade(event.tried),
        branch: event.branch,
        folder: event.folder,
      };
    case "result":
      return {
        kind: event.kind,
        at_ms: event.atMs,
        call: event.call,
        made: writeMade(event.recorded),
        made_pr: event.madePr,
        failed: Number(event.failed),
        user_decided: Number(event.userDecided),
        blocked_by: writeBlockedBy(event.blockedBy),
        background: Number(event.background),
      };
    case "background-end":
      return { kind: event.kind, at_ms: event.atMs, call: event.call };
    case "user":
      return {
        kind: event.kind,
        at_ms: event.atMs,
        branch: event.branch,
        folder: event.folder,
      };
  }
};

const eventOf = (row: EventRow): SessionEvent => {
  switch (row.kind) {
    case "call":
      return {
        kind: row.kind,
        call: row.call,
        message: row.message,
        tool: row.tool,
        atMs: row.at_ms,
        targetName: row.target_name,
        tried: readMade(row.made),
        branch: row.branch,
        folder: row.folder,
      };
    case "result":
      return {
        kind: row.kind,
        call: row.call,
        failed: row.failed === 1,
        userDecided: row.user_decided === 1,
        blockedBy:
          row.blocked_by === null ? null : readBlockedBy(row.blocked_by),
        recorded: readMade(row.made),
        madePr: row.made_pr,
        background: row.background === 1,
        atMs: row.at_ms,
      };
    case "background-end":
      return { kind: row.kind, call: row.call, atMs: row.at_ms };
    case "user":
      return {
        kind: row.kind,
        atMs: row.at_ms,
        branch: row.branch,
        folder: row.folder,
      };
  }
};

const hasCode = (error: unknown): error is Error & { code: string } =>
  error instanceof Error && "code" in error && typeof error.code === "string";

const isSqliteError = (error: unknown, names: string[]) =>
  error instanceof SQLiteError &&
  names.some((name) => error.code?.startsWith(name));

const isLocked = (error: unknown) =>
  isSqliteError(error, ["SQLITE_BUSY", "SQLITE_LOCKED"]);

const isBroken = (error: unknown) =>
  isSqliteError(error, ["SQLITE_CORRUPT", "SQLITE_NOTADB"]);

/** 다른 서버가 쓰는 동안에는 이 서버를 멈추지 않고 기다린다. */
const onceUnlocked = async <Result>(run: () => Result): Promise<Result> => {
  for (;;) {
    try {
      return run();
    } catch (error) {
      if (!isLocked(error)) throw error;
    }
    await Bun.sleep(LOCK_RETRY_MS);
  }
};

const versionOf = (db: Database) =>
  db.query<{ user_version: number }, []>("PRAGMA user_version").get()
    ?.user_version;

const isIntact = (db: Database) =>
  db.query<{ quick_check: string }, []>("PRAGMA quick_check(1)").get()
    ?.quick_check === "ok";

/** 다른 꼴의 표가 이미 있으면 `false`다. */
const createTables = (db: Database): boolean =>
  db
    .transaction(() => {
      if (versionOf(db) === SCHEMA_VERSION) return true;
      if (db.query("SELECT 1 FROM sqlite_schema LIMIT 1").get() !== null) {
        return false;
      }
      for (const statement of SCHEMA) db.run(statement);
      db.run(`PRAGMA user_version = ${SCHEMA_VERSION}`);

      return true;
    })
    .immediate();

/** 깨졌거나 표의 꼴이 다르면 `false`다. */
const setUp = (db: Database): boolean => {
  db.run(`PRAGMA busy_timeout = ${LOCK_WAIT_MS}`);
  db.run("PRAGMA journal_mode = WAL");
  db.run("PRAGMA synchronous = NORMAL");
  db.run("PRAGMA foreign_keys = ON");
  // 많은 행동을 묶어 셀 때 임시 표를 파일에 두면 느리다.
  db.run("PRAGMA temp_store = MEMORY");

  return isIntact(db) && (versionOf(db) === SCHEMA_VERSION || createTables(db));
};

/** 쓸 수 없는 색인이면 `null`이다. */
const openDatabase = (path: string): Database | null => {
  const db = new Database(path, { strict: true, create: true });

  try {
    if (setUp(db)) return db;
  } catch (error) {
    db.close();
    if (isBroken(error)) return null;
    throw error;
  }
  db.close();

  return null;
};

const openUnlocked = (path: string): Database | null => {
  for (;;) {
    try {
      return openDatabase(path);
    } catch (error) {
      if (!isLocked(error)) throw error;
    }
    Bun.sleepSync(LOCK_RETRY_MS);
  }
};

/** SQLite가 곁에 만드는 파일은 이 파일의 권한을 따른다. */
const openPrivately = (dir: string): Database | null => {
  const path = join(dir, INDEX_FILE);
  mkdirSync(dir, { recursive: true, mode: PRIVATE_FOLDER });
  closeSync(openSync(path, "a", PRIVATE_FILE));
  chmodSync(path, PRIVATE_FILE);

  return openUnlocked(path);
};

const openInFolder = (dir: string): Database => {
  const opened = openPrivately(dir);
  if (opened !== null) return opened;

  for (const name of [INDEX_FILE, ...SIDE_FILES]) {
    rmSync(join(dir, name), { force: true });
  }
  const rebuilt = openPrivately(dir);
  if (rebuilt === null) throw new Error("새로 만든 색인을 열 수 없다");

  return rebuilt;
};

const openInMemory = () => {
  const db = new Database(":memory:", { strict: true });
  setUp(db);

  return db;
};

/** 폴더에 둘 수 없으면 메모리에 두고 까닭을 준다. */
export const openIndexStore = ({
  config,
  repoRoots,
}: {
  config: Config;
  repoRoots: string[];
}): { db: Database; problem: Problem } => {
  const folder = dataFolderState(config, repoRoots);
  if (folder !== "ok") return { db: openInMemory(), problem: folder };

  try {
    return { db: openInFolder(config.dataDir), problem: null };
  } catch (error) {
    if (!hasCode(error)) throw error;

    return { db: openInMemory(), problem: "denied" };
  }
};

export const createIndexQueries = (db: Database) => {
  const stampRow = db.query<FileStamp & { id: number }, { path: string }>(
    `SELECT id, size, mtime_ms AS mtimeMs, reader_version AS readerVersion,
       end_at AS end, fingerprint
     FROM files WHERE path = $path`,
  );
  const saveFile = db.query<{ id: number }, FileStamp & { path: string }>(
    `INSERT INTO files (path, size, mtime_ms, reader_version, end_at, fingerprint)
     VALUES ($path, $size, $mtimeMs, $readerVersion, $end, $fingerprint)
     ON CONFLICT (path) DO UPDATE SET
       size = excluded.size, mtime_ms = excluded.mtime_ms,
       reader_version = excluded.reader_version, end_at = excluded.end_at,
       fingerprint = excluded.fingerprint
     RETURNING id`,
  );
  const dropEvents = db.query<null, { file: number; from: number }>(
    "DELETE FROM events WHERE file = $file AND line_start >= $from",
  );
  const dropNotes = db.query<null, { file: number; from: number }>(
    "DELETE FROM notes WHERE file = $file AND line_start >= $from",
  );
  const addEvent = db.query(
    `INSERT INTO events (file, line_start, nth, kind, at_ms, call, message, tool,
       target_name, made, made_pr, failed, user_decided, blocked_by, background, branch, folder)
     VALUES ($file, $lineStart, $nth, $kind, $at_ms, $call, $message, $tool,
       $target_name, $made, $made_pr, $failed, $user_decided, $blocked_by, $background, $branch, $folder)`,
  );
  const addNote = db.query<null, LineNote & { file: number }>(
    `INSERT INTO notes (file, line_start, kind, value)
     VALUES ($file, $lineStart, $kind, $value)`,
  );
  const eventRows = db.query<EventRow, { file: number }>(
    "SELECT * FROM events WHERE file = $file ORDER BY line_start, nth",
  );
  const noteRows = db.query<
    Pick<LineNote, "kind" | "value">,
    { file: number; before: number }
  >(
    `SELECT kind, value FROM notes
     WHERE file = $file AND line_start < $before ORDER BY line_start`,
  );
  const removeFile = db.query<null, { path: string }>(
    "DELETE FROM files WHERE path = $path",
  );
  const removeOthers = db.query<null, { paths: string }>(
    `DELETE FROM files
     WHERE path NOT IN (SELECT value FROM json_each($paths))`,
  );
  const callTimes = db.query<{ call: string; atMs: number }, { paths: string }>(
    `SELECT call, MIN(at_ms) AS atMs FROM events
     WHERE kind = 'call' AND file IN (
       SELECT id FROM files WHERE path IN (SELECT value FROM json_each($paths))
     )
     GROUP BY call ORDER BY atMs, call`,
  );
  const branchPairs = db.query<
    { file: string; branch: string },
    { paths: string }
  >(
    `SELECT DISTINCT files.path AS file, events.branch
     FROM json_each($paths) JOIN files ON files.path = value
       JOIN events ON events.file = files.id
     WHERE events.kind = 'call' AND events.branch IS NOT NULL`,
  );
  const callFiles = db.query<{ path: string }, { calls: string }>(
    `SELECT path FROM files WHERE id IN (
       SELECT events.file FROM json_each($calls) CROSS JOIN events
       WHERE events.kind = 'call' AND events.call = value
     )`,
  );
  /** `CROSS JOIN`은 SQLite가 조인의 차례를 바꾸지 못하게 한다. */
  const sharingFiles = db.query<
    { path: string },
    { among: string; others: string }
  >(
    `WITH other AS MATERIALIZED (
       SELECT id FROM files WHERE path IN (SELECT value FROM json_each($others))
     )
     SELECT path FROM files
     WHERE path IN (SELECT value FROM json_each($among)) AND EXISTS (
       SELECT 1 FROM events AS own CROSS JOIN events AS shared
       WHERE own.kind = 'call' AND own.file = files.id
         AND shared.kind = 'call' AND shared.call = own.call
         AND shared.file IN (SELECT id FROM other)
     )`,
  );
  /** 파일마다 색인의 첫 줄만 본다. */
  const firstCall = db.query<{ atMs: number | null }, { paths: string }>(
    `SELECT MIN((
       SELECT MIN(at_ms) FROM events WHERE kind = 'call' AND file = files.id
     )) AS atMs FROM files
     WHERE path IN (SELECT value FROM json_each($paths))`,
  );
  /** 범위 앞에서 처음 부른 것의 사본은 뺀다. 범위 안의 행동만 읽으려고 앞의 것은 번호로 찾는다. */
  const callCounts = db.query<
    CallCount,
    CallRange & { paths: string; stepMs: number }
  >(
    `WITH chosen AS MATERIALIZED (
       SELECT id, path FROM files
       WHERE path IN (SELECT value FROM json_each($paths))
     ), first_calls AS (
       SELECT chosen.path, events.call, events.branch, MIN(events.at_ms) AS at_ms
       FROM chosen CROSS JOIN events ON events.file = chosen.id
       WHERE events.kind = 'call'
         AND events.at_ms >= $fromMs AND events.at_ms < $toMs
       GROUP BY events.call
     )
     SELECT path AS file, branch, at_ms - at_ms % $stepMs AS atMs,
       MAX(at_ms) AS lastMs, COUNT(*) AS calls
     FROM first_calls
     WHERE NOT EXISTS (
       SELECT 1 FROM events
       WHERE events.kind = 'call' AND events.call = first_calls.call
         AND events.at_ms < $fromMs
         AND events.file IN (SELECT id FROM chosen)
     )
     GROUP BY path, branch, atMs`,
  );
  /** 파일마다 색인의 마지막 줄만 본다. */
  const lastCalls = db.query<{ file: string; atMs: number }, { paths: string }>(
    `SELECT path AS file, (
       SELECT MAX(at_ms) FROM events WHERE kind = 'call' AND file = files.id
     ) AS atMs FROM files
     WHERE path IN (SELECT value FROM json_each($paths)) AND atMs IS NOT NULL`,
  );
  /** 파일의 줄 차례다. */
  const callPlaces = db.query<CallPlace, { paths: string }>(
    `SELECT files.path AS file, events.call, events.branch, events.at_ms AS atMs
     FROM files CROSS JOIN events ON events.file = files.id
     WHERE files.path IN (SELECT value FROM json_each($paths))
       AND events.kind = 'call'
     ORDER BY files.id, events.line_start, events.nth`,
  );
  const madePrs = db.query<MadePr, { paths: string }>(
    `SELECT results.call, (
       SELECT branch FROM events AS calls
       WHERE calls.kind = 'call' AND calls.call = results.call
       ORDER BY calls.at_ms LIMIT 1
     ) AS branch, results.made_pr AS pr
     FROM files CROSS JOIN events AS results ON results.file = files.id
     WHERE files.path IN (SELECT value FROM json_each($paths))
       AND results.made_pr IS NOT NULL
     GROUP BY results.call, results.made_pr
     ORDER BY MIN(results.at_ms), results.call`,
  );
  const lastEvents = db.query<LastEvent, { paths: string }>(
    `SELECT files.path AS file, events.kind, MAX(events.at_ms) AS atMs
     FROM files CROSS JOIN events ON events.file = files.id
     WHERE files.path IN (SELECT value FROM json_each($paths))
     GROUP BY files.id, events.kind`,
  );
  const callFile = db.query<{ path: string }, { call: string }>(
    `SELECT files.path FROM events JOIN files ON files.id = events.file
     WHERE events.kind = 'call' AND events.call = $call
     ORDER BY events.at_ms, files.path LIMIT 1`,
  );

  const blockedRows = db.query<
    { file: string; call: string; atMs: number; blockedBy: string },
    []
  >(
    `SELECT files.path AS file, call, at_ms AS atMs, blocked_by AS blockedBy
     FROM events JOIN files ON files.id = events.file
     WHERE blocked_by IS NOT NULL ORDER BY at_ms, files.path`,
  );

  const callMessages = db.query<
    { file: string; call: string; message: string },
    { calls: string }
  >(
    `SELECT files.path AS file, events.call, events.message
     FROM json_each($calls) CROSS JOIN events ON events.call = value
       JOIN files ON files.id = events.file
     WHERE events.kind = 'call'`,
  );

  const stampOf = (path: string): FileStamp | null => {
    const row = stampRow.get({ path });
    if (row === null) return null;
    const { size, mtimeMs, readerVersion, end, fingerprint } = row;

    return { size, mtimeMs, readerVersion, end, fingerprint };
  };

  const factsBefore = (path: string, before: number): FoundFacts => {
    const file = stampRow.get({ path });
    const notes = file === null ? [] : noteRows.all({ file: file.id, before });
    const typed = notes.find(({ kind }) => kind === "first-typed");

    return {
      startFolder:
        notes.find(({ kind }) => kind === "start-folder")?.value ?? null,
      firstTyped: typed === undefined ? null : { briefName: typed.value },
    };
  };

  const writeFile = db.transaction((update: FileUpdate): boolean => {
    const { path, before, from, stamp, events, notes } = update;
    if (!Bun.deepEquals(stampOf(path), before)) return false;

    const saved = saveFile.get({ path, ...stamp });
    if (saved === null) throw new Error("색인에 파일을 적지 못했다");
    const file = saved.id;
    dropEvents.run({ file, from });
    dropNotes.run({ file, from });
    for (const { lineStart, nth, event } of events) {
      addEvent.run({ ...NO_COLUMNS, ...rowOf(event), file, lineStart, nth });
    }
    for (const note of notes) addNote.run({ ...note, file });

    return true;
  });

  return {
    stampOf,
    /** `before` 자리보다 앞의 줄에서 찾은 것이다. */
    factsBefore,
    /** 읽는 사이에 다른 서버가 그 파일을 고쳤으면 쓰지 않고 `false`다. */
    write: (update: FileUpdate) =>
      onceUnlocked(() => writeFile.immediate(update)),
    remove: async (path: string) => {
      if (stampOf(path) === null) return;
      await onceUnlocked(() => removeFile.run({ path }));
    },
    keepOnly: async (paths: string[]) => {
      await onceUnlocked(() =>
        removeOthers.run({ paths: JSON.stringify(paths) }),
      );
    },
    eventsOf: (path: string): SessionEvents | null => {
      const file = stampRow.get({ path });
      if (file === null) return null;
      const notes = noteRows.all({ file: file.id, before: Infinity });

      return sessionOf(
        eventRows.all({ file: file.id }).map(eventOf),
        notes.filter(({ kind }) => kind === "broken").length,
      );
    },
    factsOf: (path: string): FirstFacts | null =>
      stampOf(path) === null ? null : factsFrom(factsBefore(path, Infinity)),
    callTimesOf: (paths: string[]) =>
      callTimes.all({ paths: JSON.stringify(paths) }),
    callCountsOf: (paths: string[], { fromMs, toMs }: CallRange) =>
      callCounts.all({
        paths: JSON.stringify(paths),
        fromMs,
        toMs,
        stepMs: COUNT_STEP_MS,
      }),
    lastCallsOf: (paths: string[]) =>
      lastCalls.all({ paths: JSON.stringify(paths) }),
    callPlacesOf: (paths: string[]) =>
      callPlaces.all({ paths: JSON.stringify(paths) }),
    madePrsOf: (paths: string[]) =>
      madePrs.all({ paths: JSON.stringify(paths) }),
    lastEventsOf: (paths: string[]) =>
      lastEvents.all({ paths: JSON.stringify(paths) }),
    branchesOf: (paths: string[]) =>
      branchPairs.all({ paths: JSON.stringify(paths) }),
    filesWith: (calls: string[]) =>
      callFiles.all({ calls: JSON.stringify(calls) }).map(({ path }) => path),
    filesSharing: (among: string[], others: string[]) =>
      sharingFiles
        .all({
          among: JSON.stringify(among),
          others: JSON.stringify(others),
        })
        .map(({ path }) => path),
    blockedResults: () =>
      blockedRows.all().map(({ blockedBy, ...row }) => ({
        ...row,
        blockedBy: readBlockedBy(blockedBy),
      })),
    messagesOf: (calls: string[]) =>
      callMessages.all({ calls: JSON.stringify(calls) }),
    firstCallMs: (paths: string[]) =>
      firstCall.get({ paths: JSON.stringify(paths) })?.atMs ?? null,
    fileOf: (call: string) => callFile.get({ call })?.path ?? null,
    close: () => db.close(),
  };
};

export type IndexQueries = ReturnType<typeof createIndexQueries>;
