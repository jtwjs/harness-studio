import { open, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Config } from "../config.ts";
import type { ChangeEvent } from "../contract.ts";
import { mapInBatches } from "./file-memory.ts";
import { HOOK_LOG_EXTENSION, hookSessionsIn } from "./hook-log.ts";
import { findLogFiles, type LogLine, readLines } from "./log-lines.ts";
import { projectListFileOf } from "./project-list.ts";
import { RULE_LOG_EXTENSION, ruleSessionsIn } from "./rule-log.ts";
import {
  findSessionFiles,
  findSubagentFiles,
  isSubagentFile,
  sessionOfFile,
} from "./session-log.ts";

export type Marks = Map<string, { size: number; mtimeMs: number }>;
export type Change = { path: string; fromByte: number };
/** `session`이 `null`이면 어느 세션인지 모른다. */
export type Touched = { session: string | null; hasFile: boolean };

type Send = (event: ChangeEvent) => void;
type Settings = { config: Config; now: () => Date };

const DAY_MS = 24 * 60 * 60_000;
/** 기록의 한 줄보다 넉넉히 길다. */
const LONGEST_LINE_BYTES = 64 * 1024;
const NEWLINE = 0x0a;
const UNKNOWN: Touched = { session: null, hasFile: false };

/** `after`의 차례이고 지운 파일이 뒤다. */
export const findChanges = (before: Marks, after: Marks): Change[] => {
  const changed = [...after].flatMap(([path, { size, mtimeMs }]) => {
    const last = before.get(path);
    if (last?.size === size && last.mtimeMs === mtimeMs) return [];
    const isGrown = last !== undefined && last.size < size;

    return [{ path, fromByte: isGrown ? last.size : 0 }];
  });
  const gone = [...before.keys()]
    .filter((path) => !after.has(path))
    .map((path) => ({ path, fromByte: 0 }));

  return [...changed, ...gone];
};

/** 듣는 쪽이 있는 동안만 `look`을 되풀이하고, 한 번에 하나만 본다. */
export const createRecordWatch = ({
  look,
  eventOf,
  wait,
}: {
  look: () => Promise<Marks>;
  /** 프로젝트가 없고 목록도 그대로면 알리지 않는다. */
  eventOf: (changes: Change[]) => Promise<ChangeEvent>;
  wait: () => Promise<void>;
}) => {
  const listeners = new Set<{ send: Send }>();
  let isWatching = false;

  const announce: Send = (event) => {
    if (event.projects.length === 0 && !event.listChanged) return;
    for (const { send } of listeners) send(event);
  };

  /** 다음에 견줄 값을 낸다. 실패하면 앞의 값을 그대로 내서 그 사이의 변화가 다음 번에 든다. */
  const check = async (before: Marks | null): Promise<Marks | null> => {
    try {
      const after = await look();
      const changes = before === null ? [] : findChanges(before, after);
      if (changes.length > 0) announce(await eventOf(changes));

      return after;
    } catch {
      return before;
    }
  };

  const watch = async () => {
    isWatching = true;
    let marks = await check(null);
    while (listeners.size > 0) {
      await wait();
      if (listeners.size > 0) marks = await check(marks);
    }
    isWatching = false;
  };

  return {
    /** 그만 듣는 함수를 낸다. */
    listen: (send: Send): (() => void) => {
      const listener = { send };
      listeners.add(listener);
      if (!isWatching) void watch();

      return () => {
        listeners.delete(listener);
      };
    },
    announce,
  };
};

const markFiles = async (paths: string[]): Promise<Marks> => {
  const found = await mapInBatches(paths, async (path) => {
    const stats = await stat(path).catch(() => null);

    return stats === null
      ? []
      : [[path, { size: stats.size, mtimeMs: stats.mtimeMs }] as const];
  });

  return new Map(found.flat());
};

/** 맡긴 에이전트의 파일은 최근 하루에 고친 세션의 것만 본다. */
export const lookAtRecords = async ({
  config,
  now,
}: Settings): Promise<Marks> => {
  const [sessionFiles, hookFiles, ruleFiles] = await Promise.all([
    findSessionFiles(config.sessionLogDir),
    findLogFiles(config.hookLogDir, HOOK_LOG_EXTENSION),
    findLogFiles(config.ruleLogDir, RULE_LOG_EXTENSION),
  ]);
  const sessions = await markFiles([...sessionFiles.values()]);
  const sinceMs = now().getTime() - DAY_MS;
  const helpers = await mapInBatches(
    [...sessions].filter(([, { mtimeMs }]) => mtimeMs >= sinceMs),
    ([path]) => findSubagentFiles(path),
  );
  const others = await markFiles([
    ...helpers.flat(),
    ...hookFiles,
    ...ruleFiles,
    projectListFileOf(config.dataDir),
    ...(config.workLogFile === null ? [] : [config.workLogFile]),
  ]);

  return new Map([...sessions, ...others]);
};

/** 앞에 본 끝이 줄의 가운데일 수 있어, 그 줄이 시작하는 자리로 돌아간다. */
const findLineStart = async (path: string, at: number): Promise<number> => {
  const from = Math.max(0, at - LONGEST_LINE_BYTES);
  const handle = await open(path);

  try {
    const { buffer, bytesRead } = await handle.read(
      Buffer.alloc(at - from),
      0,
      at - from,
      from,
    );

    return from + buffer.subarray(0, bytesRead).lastIndexOf(NEWLINE) + 1;
  } finally {
    await handle.close();
  }
};

/** 줄바꿈이 없는 마지막 조각은 줄이 다 붙은 번에 읽는다. */
const readAddedSessions = async (
  { path, fromByte }: Change,
  sessionsIn: (line: LogLine) => (string | null)[],
): Promise<Touched[]> => {
  const sessions = new Set<string | null>();
  const start = fromByte === 0 ? 0 : await findLineStart(path, fromByte);
  for await (const line of readLines(path, start)) {
    if (line.unterminated) continue;
    for (const session of sessionsIn(line)) sessions.add(session);
  }

  return [...sessions].map((session) => ({ session, hasFile: false }));
};

/** 세션이 하루 넘게 쉬면 맡긴 에이전트의 파일은 지운 것처럼, 다시 이으면 새것처럼 보인다. */
const isOnlyUnwatched = async (path: string, sinceMs: number) => {
  const stats = await stat(path).catch(() => null);

  return stats !== null && stats.mtimeMs < sinceMs;
};

/** 바뀐 파일과 붙은 줄이 가리키는 세션이다. */
export const findTouched = async (
  { config, now }: Settings,
  changes: Change[],
): Promise<Touched[]> => {
  const isIn = (dir: string | null, path: string) =>
    dir !== null && join(dir, basename(path)) === path;
  const touchedBy = async (change: Change): Promise<Touched[]> => {
    const { path } = change;
    const unknownWhenGone = () => [UNKNOWN];
    if (path === config.workLogFile) return [UNKNOWN];
    if (isIn(config.hookLogDir, path) && path.endsWith(HOOK_LOG_EXTENSION)) {
      return readAddedSessions(change, hookSessionsIn).catch(unknownWhenGone);
    }
    if (isIn(config.ruleLogDir, path) && path.endsWith(RULE_LOG_EXTENSION)) {
      return readAddedSessions(change, ruleSessionsIn).catch(unknownWhenGone);
    }
    const sinceMs = now().getTime() - DAY_MS;
    if (isSubagentFile(path) && (await isOnlyUnwatched(path, sinceMs))) {
      return [];
    }

    return [{ session: sessionOfFile(path), hasFile: true }];
  };

  return (await mapInBatches(changes, touchedBy)).flat();
};
