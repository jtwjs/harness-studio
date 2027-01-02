import { open, readFile, stat } from "node:fs/promises";
import type { StatusResponse } from "../contract.ts";
import type { BlockedBy } from "./blocked-by.ts";
import { mapInBatches } from "./file-memory.ts";
import { fingerprintBefore, type PlacedLine, readLines } from "./log-lines.ts";
import {
  type CallCount,
  type CallPlace,
  createIndexQueries,
  type FileStamp,
  type FileUpdate,
  type IndexQueries,
  type LastEvent,
  type LineNote,
  type MadePr,
  openIndexStore,
  type PlacedEvent,
} from "./session-index-store.ts";
import {
  addFacts,
  type FirstFacts,
  findSubagentFiles,
  type FoundFacts,
  parseSessionLine,
  READER_VERSION,
  readFirstFacts,
  type SessionEvents,
} from "./session-log.ts";

export type SessionIndex = {
  /** 넘긴 파일만 지금 크기와 고친 때에 맞춘다. 같은 파일을 맞추는 일은 함께 기다린다. */
  refresh: (files: string[]) => Promise<void>;
  /**
   * `kept`에도 `files`에도 없는 파일을 색인에서 뺀 뒤 `files`를 맞춘다.
   * 둘 다 본 세션 파일이고, 맡긴 에이전트의 파일은 따라온다.
   */
  refreshAll: (files: string[], kept?: string[]) => Promise<void>;
  /** 맞춘 적이 없거나 읽지 못한 파일은 `null`이다. */
  eventsOf: (file: string) => SessionEvents | null;
  /** 맞춘 적이 없거나 읽지 못한 파일은 `null`이다. */
  factsOf: (file: string) => FirstFacts | null;
  /**
   * 본 세션 파일에서 시작 폴더로 간다. 못 찾은 파일은 없다.
   * 찾은 것은 들고 있다가 다시 낸다. 넘기지 않은 파일의 것은 버리므로, 지금 있는 파일을 모두 넘긴다.
   */
  startFoldersOf: (files: string[]) => Promise<Map<string, string>>;
  /** 겹친 부른 번호는 가장 이른 때 하나다. */
  callTimesOf: (files: string[]) => { call: string; atMs: number }[];
  /**
   * 그 파일들의 행동을 파일 · 브랜치 · 15분으로 묶어 센다. 범위는 `toMs` 앞까지다.
   * 겹친 부른 번호는 가장 이른 때의 것 하나만 센다.
   */
  callCountsOf: (
    files: string[],
    range: { fromMs: number; toMs: number },
  ) => CallCount[];
  /** 파일마다 마지막 행동의 때다. 행동이 없는 파일은 없다. */
  lastCallsOf: (files: string[]) => { file: string; atMs: number }[];
  /** 파일마다 줄의 차례다. 이어 연 세션이 베낀 것도 든다. */
  callPlacesOf: (files: string[]) => CallPlace[];
  /** 이른 것부터고, 이어 연 세션이 베낀 것은 한 번만 있다. */
  madePrsOf: (files: string[]) => MadePr[];
  /** 파일과 사건의 종류마다 마지막 때다. 없는 종류는 없다. */
  lastEventsOf: (files: string[]) => LastEvent[];
  /** 파일마다 행동이 있던 브랜치다. 같은 짝은 한 번만 있다. */
  branchesOf: (files: string[]) => { file: string; branch: string }[];
  /** 그 부른 번호가 하나라도 든 모든 파일이다. */
  filesWith: (calls: string[]) => string[];
  /** `among` 가운데 `others`의 파일과 부른 번호가 같은 행동이 든 파일이다. 다른 파일을 거쳐 이어진 것은 들지 않는다. */
  filesSharing: (among: string[], others: string[]) => string[];
  /** 그 부른 번호가 든 파일마다 하나다. `message`는 메시지 번호다. */
  messagesOf: (
    calls: string[],
  ) => { file: string; call: string; message: string }[];
  /** 색인에 든 모든 파일의 훅에 막힌 결과다. 이른 것부터고, 이어 연 세션이 베낀 것도 든다. */
  blockedResults: () => {
    file: string;
    call: string;
    atMs: number;
    blockedBy: BlockedBy;
  }[];
  /** 가장 이른 행동의 때다. 색인에 없는 파일은 읽지 않고 뺀다. */
  firstCallMs: (files: string[]) => number | null;
  /** 여러 파일에 있으면 가장 이른 때의 파일이다. */
  fileOf: (call: string) => string | null;
  /** 읽을 파일이 있는 `refreshAll`이 도는 동안만 `building`이다. */
  state: () => Omit<StatusResponse["index"], "projects">;
  close: () => void;
};

type ReadPart = Pick<FileUpdate, "events" | "notes"> & { end: number };
type Stats = Pick<FileStamp, "size" | "mtimeMs">;
/** 줄에서 값을 추리는 법이다. `version`이 다르면 이미 읽은 파일도 다시 읽는다. */
type Reader = { version: number; outsidePhrases: string[] };
type Progress = { totalFiles: number; readFiles: number };

const readOutsidePhrases = async (file: string): Promise<string[]> => {
  const text = await readFile(file, "utf8").catch(() => "");

  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
};

const readerOf = (outsidePhrases: string[]): Reader => ({
  version: Bun.hash.crc32(JSON.stringify([READER_VERSION, outsidePhrases])),
  outsidePhrases,
});

const fingerprintAt = async (path: string, end: number): Promise<string> => {
  const handle = await open(path);

  try {
    return await fingerprintBefore(handle, end);
  } finally {
    await handle.close();
  }
};

const findStart = async (
  path: string,
  size: number,
  before: FileStamp | null,
  { version }: Reader,
): Promise<number> => {
  const canContinue =
    before !== null &&
    before.readerVersion === version &&
    size > before.size &&
    (await fingerprintAt(path, before.end)) === before.fingerprint;

  return canContinue ? before.end : 0;
};

const notesOf = (
  { start: lineStart }: PlacedLine,
  broken: boolean,
  before: FoundFacts,
  after: FoundFacts,
): LineNote[] => [
  ...(broken ? [{ lineStart, kind: "broken", value: null } as const] : []),
  ...(before.startFolder === after.startFolder
    ? []
    : [{ lineStart, kind: "start-folder", value: after.startFolder } as const]),
  ...(before.firstTyped !== null || after.firstTyped === null
    ? []
    : [
        {
          lineStart,
          kind: "first-typed",
          value: after.firstTyped.briefName,
        } as const,
      ]),
];

const readPart = async (
  path: string,
  from: number,
  known: FoundFacts,
  { outsidePhrases }: Reader,
): Promise<ReadPart> => {
  const events: PlacedEvent[] = [];
  const notes: LineNote[] = [];
  let found = known;
  let end = from;

  for await (const line of readLines(path, from)) {
    const parsed = parseSessionLine(line, outsidePhrases);
    const after = addFacts(found, parsed.fields);
    events.push(
      ...parsed.events.map((event, nth) => ({
        lineStart: line.start,
        nth,
        event,
      })),
    );
    notes.push(...notesOf(line, parsed.broken, found, after));
    found = after;
    if (!line.unterminated) end = line.end;
  }

  return { events, notes, end };
};

const isCurrent = (
  stamp: FileStamp | null,
  { size, mtimeMs }: Stats,
  { version }: Reader,
) =>
  stamp?.size === size &&
  stamp.mtimeMs === mtimeMs &&
  stamp.readerVersion === version;

type Matching = { store: IndexQueries; reader: Reader };

const readUpdate = async (
  { store, reader }: Matching,
  path: string,
  { size, mtimeMs }: Stats,
  before: FileStamp | null,
): Promise<FileUpdate> => {
  const from = await findStart(path, size, before, reader);
  const { events, notes, end } = await readPart(
    path,
    from,
    store.factsBefore(path, from),
    reader,
  );
  const fingerprint = await fingerprintAt(path, end);

  return {
    path,
    before,
    from,
    stamp: { size, mtimeMs, readerVersion: reader.version, end, fingerprint },
    events,
    notes,
  };
};

const createMatcher = (matching: Matching) => {
  const { store, reader } = matching;
  const running = new Map<string, Promise<void>>();

  /** 읽는 사이에 다른 서버가 고쳐 다시 해야 하면 `false`다. */
  const tryMatch = async (path: string): Promise<boolean> => {
    const before = store.stampOf(path);
    const stats = await stat(path).catch(() => null);
    if (stats !== null && isCurrent(before, stats, reader)) return true;

    const update =
      stats &&
      (await readUpdate(matching, path, stats, before).catch(() => null));
    if (update !== null) return store.write(update);
    await store.remove(path);

    return true;
  };

  const match = async (path: string): Promise<void> => {
    while (!(await tryMatch(path)));
  };

  return (path: string): Promise<void> => {
    const joined = running.get(path);
    if (joined) return joined;

    const matching = match(path).finally(() => running.delete(path));
    running.set(path, matching);

    return matching;
  };
};

/** 아직 맞추지 않은 파일은 앞부분만 읽는다. 끝까지 맞추지 않는다. */
export const findStartFolder = async (
  index: Pick<SessionIndex, "factsOf">,
  file: string,
): Promise<string | null> =>
  index.factsOf(file)?.startFolder ?? (await readFirstFacts(file)).startFolder;

const sizeOf = (file: string): Promise<number | null> =>
  stat(file).then(
    ({ size }) => size,
    () => null,
  );

const createStartFolderFinder = (
  index: Pick<SessionIndex, "factsOf">,
): SessionIndex["startFoldersOf"] => {
  let held = new Map<string, { folder: string; size: number }>();

  return async (files) => {
    const results = await mapInBatches(files, async (file) => {
      const size = await sizeOf(file);
      const before = held.get(file);
      const canReuse =
        before !== undefined && size !== null && size >= before.size;
      const folder = canReuse
        ? before.folder
        : await findStartFolder(index, file);

      return folder === null ? [] : [{ file, folder, size }];
    });
    const found = results.flat();
    held = new Map(
      found.flatMap(({ file, folder, size }) =>
        size === null ? [] : [[file, { folder, size }] as const],
      ),
    );

    return new Map(found.map(({ file, folder }) => [file, folder]));
  };
};

const withSubagentFiles = async (sessionFiles: string[]) => {
  const found = await mapInBatches([...new Set(sessionFiles)], async (file) => [
    file,
    ...(await findSubagentFiles(file)),
  ]);

  return [...new Set(found.flat())];
};

/** 세션 기록에서 추린 값을 자료 폴더에 두고, 바뀐 파일만 다시 읽는다. */
export const openSessionIndex = async (
  settings: Parameters<typeof openIndexStore>[0],
): Promise<SessionIndex> => {
  const reader = readerOf(
    await readOutsidePhrases(settings.config.outsideHooksFile),
  );
  const { db, problem } = openIndexStore(settings);
  const store = createIndexQueries(db);
  const match = createMatcher({ store, reader });
  let building = 0;
  let shown: Progress = { totalFiles: 0, readFiles: 0 };

  return {
    refresh: async (files) => {
      await mapInBatches([...new Set(files)], match);
    },
    refreshAll: async (files, kept = files) => {
      const remove = async () =>
        store.keepOnly(await withSubagentFiles([...files, ...kept]));
      if (files.length === 0) return remove();

      const progress = { totalFiles: new Set(files).size, readFiles: 0 };
      shown = progress;
      building += 1;
      try {
        await remove();
        const wanted = await withSubagentFiles(files);
        progress.totalFiles = wanted.length;
        await mapInBatches(wanted, async (file) => {
          await match(file);
          progress.readFiles += 1;
        });
      } finally {
        building -= 1;
      }
    },
    eventsOf: store.eventsOf,
    factsOf: store.factsOf,
    startFoldersOf: createStartFolderFinder(store),
    callTimesOf: store.callTimesOf,
    callCountsOf: store.callCountsOf,
    lastCallsOf: store.lastCallsOf,
    callPlacesOf: store.callPlacesOf,
    madePrsOf: store.madePrsOf,
    lastEventsOf: store.lastEventsOf,
    branchesOf: store.branchesOf,
    filesWith: store.filesWith,
    filesSharing: store.filesSharing,
    messagesOf: store.messagesOf,
    blockedResults: store.blockedResults,
    firstCallMs: store.firstCallMs,
    fileOf: store.fileOf,
    state: () => ({
      state: building === 0 ? "ready" : "building",
      ...shown,
      problem,
    }),
    close: store.close,
  };
};
