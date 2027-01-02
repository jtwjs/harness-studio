import type { FoundProject } from "./found-projects.ts";
import type { SessionIndex } from "./sources/session-index.ts";

export type IndexSync = {
  /** 목록이 마지막으로 맞춘 것과 다르면 뒤에서 맞추기 시작한다. 던지지 않는다. */
  follow: (projects: FoundProject[]) => void;
  /** 도는 것이 모두 끝날 때까지 기다린다. */
  settled: () => Promise<void>;
  /** 지금 읽는 프로젝트의 `key`다. 빼기만 할 때는 비어 있다. */
  reading: () => string[];
};

export const withoutThrowing = async (run: () => Promise<void>) => {
  try {
    await run();
  } catch (error) {
    // 예외의 메시지에는 경로가 들 수 있다.
    console.error(error instanceof Error ? error.name : typeof error);
  }
};

const filesOf = (projects: FoundProject[]) =>
  projects.flatMap(({ sessionFiles }) => [...sessionFiles.values()]);

/** 색인을 추가한 프로젝트의 파일에 맞춘다. 한 번에 하나만 돈다. */
export const createIndexSync = ({
  index,
  onSettled,
}: {
  index: SessionIndex;
  onSettled: () => Promise<void>;
}): IndexSync => {
  /** 마지막으로 맞춘 본 클론이다. 맞춘 적이 없거나 실패했으면 `null`이다. */
  let synced: Set<string> | null = null;
  let waiting: FoundProject[] | null = null;
  let isRunning = false;
  let keys: string[] = [];
  let last: Promise<void> = Promise.resolve();

  const isSynced = (added: FoundProject[]) =>
    synced?.size === added.length &&
    added.every(({ clone }) => synced?.has(clone));

  const match = async (added: FoundProject[]) => {
    const fresh = added.filter(({ clone }) => synced?.has(clone) !== true);
    synced = null;
    keys = fresh.map(({ row }) => row.key);

    try {
      await index.refreshAll(filesOf(fresh), filesOf(added));
      synced = new Set(added.map(({ clone }) => clone));
    } finally {
      keys = [];
    }
  };

  const matchUntilLast = async (added: FoundProject[]): Promise<void> => {
    await withoutThrowing(() => match(added));
    const next = waiting;
    waiting = null;
    if (next !== null && !isSynced(next)) await matchUntilLast(next);
  };

  const run = async (added: FoundProject[]) => {
    isRunning = true;
    await matchUntilLast(added);
    isRunning = false;
    // 실패한 뒤에 알리면 다시 읽는 요청이 맞추기를 또 불러 끝나지 않는다.
    if (synced !== null) await withoutThrowing(onSettled);
  };

  const settled = async (): Promise<void> => {
    const waited = last;
    await waited;
    if (last !== waited) await settled();
  };

  return {
    follow: (projects) => {
      const added = projects.filter(({ isAdded }) => isAdded);
      if (isRunning) waiting = added;
      else if (!isSynced(added)) last = run(added);
    },
    settled,
    reading: () => keys,
  };
};
