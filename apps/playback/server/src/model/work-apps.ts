import type { ChangedFiles } from "../sources/changed-files.ts";

/** 「공통」이다. 폴더의 이름이 될 수 없는 글자다. */
export const COMMON_APP = "/";

export type WorkApps = {
  /** 본 클론에서 본 앱 폴더의 경로다. 비었으면 「공통」이다. */
  apps: { folder: string; isUncommitted: boolean }[];
  /** 바뀐 파일이 하나도 없는데 브랜치가 남아 있다. */
  isUnknown: boolean;
};
type AppOf = (file: string) => string | null;
/** 한 곳에서 찾은 한 작업의 바뀐 파일이다. */
type Change = {
  work: string | null;
  from: "merged" | "branch" | "worktree";
  files: string[];
};
type Sources = {
  changed: ChangedFiles;
  patterns: string[];
  madePrs: { pr: number; work: string | null }[];
  workOfBranch: (branch: string) => string | null;
};

const ANY_FOLDER = "*";

const isMatched = (part: string, name: string | undefined) =>
  part === ANY_FOLDER
    ? name !== undefined && !name.startsWith(".")
    : part === name;

const folderBy = (pattern: string, file: string): string | null => {
  const parts = pattern.split("/");
  const names = file.split("/");
  const isInside =
    names.length > parts.length &&
    parts.every((part, at) => isMatched(part, names[at]));

  return isInside ? names.slice(0, parts.length).join("/") : null;
};

/** `patterns`는 `frontend`나 `apps/*` 꼴이다. 앱 밖이면 `null`이다. */
export const createAppOf =
  (patterns: string[]): AppOf =>
  (file) =>
    patterns
      .map((pattern) => folderBy(pattern, file))
      .reduce(
        (longest, folder) =>
          (folder?.length ?? 0) > (longest?.length ?? 0) ? folder : longest,
        null,
      );

const changesIn = ({
  changed: { merged, branches, uncommitted },
  madePrs,
  workOfBranch,
}: Sources): Change[] => [
  ...madePrs.map(({ pr, work }) => ({
    work,
    from: "merged" as const,
    files: merged.get(pr) ?? [],
  })),
  ...[...branches].map(([branch, files]) => ({
    work: workOfBranch(branch),
    from: "branch" as const,
    files,
  })),
  ...[...uncommitted].map(([branch, files]) => ({
    work: workOfBranch(branch),
    from: "worktree" as const,
    files,
  })),
];

const foldersIn = (changes: Change[], appOf: AppOf) =>
  new Set(
    changes.flatMap(({ files }) => files.flatMap((file) => appOf(file) ?? [])),
  );

const workAppsOf = (changes: Change[], appOf: AppOf): WorkApps => {
  const committed = foldersIn(
    changes.filter(({ from }) => from !== "worktree"),
    appOf,
  );

  return {
    apps: [...foldersIn(changes, appOf)].map((folder) => ({
      folder,
      isUncommitted: !committed.has(folder),
    })),
    isUnknown:
      changes.some(({ from }) => from === "branch") &&
      changes.every(({ files }) => files.length === 0),
  };
};

/** 작업마다 바뀐 파일로 앱을 정한다. 합친 커밋 · 브랜치 · 워크트리에서 찾은 것을 모두 더한다. */
export const placeWorksInApps = (
  sources: Sources,
): ((work: string) => WorkApps) => {
  const appOf = createAppOf(sources.patterns);
  const byWork = new Map(
    [...Map.groupBy(changesIn(sources), ({ work }) => work)].map(
      ([work, changes]) => [work, workAppsOf(changes, appOf)],
    ),
  );

  return (work) => byWork.get(work) ?? { apps: [], isUnknown: false };
};
