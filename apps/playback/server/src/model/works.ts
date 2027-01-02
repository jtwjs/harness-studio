import type { DayAction, DayWork } from "../contract.ts";

type Call = {
  call: string;
  session: string;
  branch: string | null;
  delegated: DayAction["delegated"];
  atMs: number;
};

type Work = Omit<DayWork, "drifted" | "unreadAgentFiles" | "running">;
type WorkName = Pick<Work, "key" | "name" | "nameFrom" | "kind">;
type Day = { fromMs: number; toMs: number };
export type WorkRecords = {
  calls: Call[];
  /** 트랙을 아는 부른 번호만 있다. */
  trackOfCall: Map<string, string>;
  /** 트랙에서 이름으로 간다. */
  titles: Map<string, string>;
  baseBranches: string[];
};
export type PlacedWorks = {
  workOf: Map<string, string>;
  /** 행동이 아닌 기록의 작업이다. 그날에 없는 작업일 수 있고, 브랜치로 알 수 없으면 `null`이다. */
  workOfBranch: (branch: string | null) => string | null;
};
type WorkKey = { kind: "track" | "branch" | "session"; name: string };

/** 브랜치 없이 연 폴더의 줄에는 깃이 이 글자를 준다. */
const NO_BRANCH = "HEAD";
const PHASE_BREAK = "--";

export const branchOf = ({ branch }: Pick<Call, "branch">) =>
  branch === NO_BRANCH ? null : branch;

const parentBranchOf = (branch: string) => {
  const at = branch.indexOf(PHASE_BREAK);

  return at === -1 ? null : branch.slice(0, at);
};

/**
 * 맡긴 행동을 따라 끝까지 올라간다. 기록이 서로를 가리키면 한 바퀴에서 멈춘다.
 * 맡긴 행동을 못 찾으면 거기까지 올라간 행동을 내고, 그 행동의 `delegated`는 `null`이 아니다.
 */
export const createRootOf = <Linked extends Pick<Call, "call" | "delegated">>(
  calls: Linked[],
): ((call: Linked) => Linked) => {
  const callById = new Map(calls.map((call) => [call.call, call]));
  const climb = (call: Linked, passed: Set<string>): Linked => {
    const by = call.delegated?.by ?? null;
    const parent = by === null ? undefined : callById.get(by);
    if (parent === undefined || passed.has(parent.call)) return call;

    return climb(parent, new Set([...passed, parent.call]));
  };

  return (call) => climb(call, new Set([call.call]));
};

/** 가까운 앞의 트랙을 쓰고, 앞이 없으면 가장 이른 뒤의 것을 쓴다. */
const spreadTracks = (calls: Call[], trackOfCall: Map<string, string>) => {
  let nearest = calls
    .map(({ call }) => trackOfCall.get(call))
    .find((track) => track !== undefined);

  return calls.flatMap(({ call }) => {
    nearest = trackOfCall.get(call) ?? nearest;

    return nearest === undefined ? [] : [[call, nearest] as const];
  });
};

const fillTracks = (calls: Call[], trackOfCall: Map<string, string>) => {
  const bySessionAndBranch = Map.groupBy(calls, (call) =>
    JSON.stringify([call.session, branchOf(call)]),
  );

  return new Map(
    [...bySessionAndBranch.values()].flatMap((same) =>
      spreadTracks(same, trackOfCall),
    ),
  );
};

/** 브랜치마다 처음 나온 트랙이다. 트랙을 모르는 브랜치는 `null`이다. */
const trackByBranch = (calls: Call[], tracks: Map<string, string>) =>
  new Map(
    [...Map.groupBy(calls, branchOf)].map(([branch, same]) => [
      branch,
      same
        .map(({ call }) => tracks.get(call))
        .find((track) => track !== undefined) ?? null,
    ]),
  );

const KEY_KINDS = new Map<string, WorkKey["kind"]>([
  ["t", "track"],
  ["b", "branch"],
  ["s", "session"],
]);

/** `DayWork`의 `key`가 아닌 글자면 `null`이다. */
export const readWorkKey = (key: string): WorkKey | null => {
  const [mark = "", ...rest] = key.split(":");
  const kind = KEY_KINDS.get(mark);

  return kind === undefined ? null : { kind, name: rest.join(":") };
};

/** 이름을 작업 기록에서 찾았을 때만 트랙이 있다. */
export const trackOf = ({
  key,
  nameFrom,
}: Pick<WorkName, "key" | "nameFrom">): string | null =>
  nameFrom === "title" ? (readWorkKey(key)?.name ?? null) : null;

const isJoinable = (
  branch: string | null,
  baseBranches: string[],
): branch is string =>
  branch !== null && branch !== NO_BRANCH && !baseBranches.includes(branch);

/** 갈래 브랜치는 `isKnown`인 앞 이름이 있으면 그 이름이고, 나머지는 자기 이름이다. 기준 브랜치에는 합치지 않는다. */
const createJoinedNameOf =
  (isKnown: (branch: string) => boolean, baseBranches: string[]) =>
  (branch: string): string => {
    const parent = parentBranchOf(branch);

    return isJoinable(parent, baseBranches) && isKnown(parent)
      ? parent
      : branch;
  };

type CountedBranch = { name: string; isBase: boolean };

/** `known`은 한 프로젝트의 브랜치다. 브랜치를 모르면 `null`을 낸다. */
export const createCountedBranchOf = ({
  known,
  baseBranches,
}: {
  known: Set<string | null>;
  baseBranches: string[];
}): ((line: Pick<Call, "branch">) => CountedBranch | null) => {
  const joinedNameOf = createJoinedNameOf(
    (branch) => known.has(branch),
    baseBranches,
  );

  return (line) => {
    const branch = branchOf(line);
    if (branch === null) return null;

    return baseBranches.includes(branch)
      ? { name: branch, isBase: true }
      : { name: joinedNameOf(branch), isBase: false };
  };
};

/** `own`과 그 `--` 앞의 이름이다. 앞 이름의 브랜치가 있는지는 모르고, 기준 브랜치는 뺀다. */
export const findOwnAndParentBranches = ({
  own,
  baseBranches,
}: {
  own: string[];
  baseBranches: string[];
}): Set<string> => {
  const joinable = own.filter((branch) => isJoinable(branch, baseBranches));
  const parents = joinable
    .map(parentBranchOf)
    .filter((parent) => isJoinable(parent, baseBranches));

  return new Set([...joinable, ...parents]);
};

/**
 * `own`의 작업을 정할 때 같이 볼 브랜치다. 앞 이름의 브랜치와 거기서 갈라진 브랜치가 든다.
 * 기준 브랜치의 작업은 세션마다 정해져 뺀다.
 */
export const findRelatedBranches = ({
  own,
  known,
  baseBranches,
}: {
  own: string[];
  known: string[];
  baseBranches: string[];
}): string[] => {
  const seeds = new Set<string | null>(
    own.filter((branch) => isJoinable(branch, baseBranches)),
  );
  const ownAndParents = findOwnAndParentBranches({ own, baseBranches });

  return known.filter(
    (branch) =>
      isJoinable(branch, baseBranches) &&
      (ownAndParents.has(branch) || seeds.has(parentBranchOf(branch))),
  );
};

const trackWork = (track: string, titles: Map<string, string>): WorkName => {
  const title = titles.get(track);

  return {
    key: `t:${track}`,
    name: title ?? track,
    nameFrom: title === undefined ? "track" : "title",
    kind: "work",
  };
};

const branchWork = (branch: string): WorkName => ({
  key: `b:${branch}`,
  name: branch,
  nameFrom: "branch",
  kind: "work",
});

const sessionWork = (session: string, branch: string | null): WorkName => ({
  key: `s:${session}`,
  name: branch ?? session,
  nameFrom: "session",
  kind: "session",
});

const createWorkNames = ({
  calls,
  trackOfCall,
  titles,
  baseBranches,
}: WorkRecords) => {
  const tracks = fillTracks(calls, trackOfCall);
  const branchTracks = trackByBranch(calls, tracks);
  const joinedNameOf = createJoinedNameOf(
    (branch) => branchTracks.has(branch),
    baseBranches,
  );

  const workOfTrackedBranch = (branch: string): WorkName | null => {
    const track = branchTracks.get(branch) ?? null;

    return track === null ? null : trackWork(track, titles);
  };

  const workOfBranch = (branch: string): WorkName => {
    const joined = joinedNameOf(branch);
    if (joined === branch) return branchWork(branch);

    return workOfTrackedBranch(joined) ?? branchWork(joined);
  };

  const workOfCall = (call: Call): WorkName => {
    const track = tracks.get(call.call);
    if (track !== undefined) return trackWork(track, titles);

    const branch = branchOf(call);
    if (branch === null || baseBranches.includes(branch)) {
      return sessionWork(call.session, branch);
    }

    return workOfBranch(branch);
  };

  return {
    workOfCall,
    /** 브랜치가 없거나 기준 브랜치면 `null`이다. */
    workOfLine: (line: Pick<Call, "branch">): WorkName | null => {
      const branch = branchOf(line);
      if (branch === null || baseBranches.includes(branch)) return null;

      return workOfTrackedBranch(branch) ?? workOfBranch(branch);
    },
  };
};

const placeCalls = (records: WorkRecords) => {
  const rootOf = createRootOf(records.calls);
  const { workOfCall, workOfLine } = createWorkNames(records);
  const placed = records.calls.map((call) => ({
    call: call.call,
    atMs: call.atMs,
    work: workOfCall(rootOf(call)),
  }));
  const works: PlacedWorks = {
    workOf: new Map(placed.map(({ call, work }) => [call, work.key])),
    workOfBranch: (branch) => workOfLine({ branch })?.key ?? null,
  };

  return { placed, ...works };
};

/** 날을 가르지 않고 작업만 정한다. 받는 값은 `groupWorks`와 같다. */
export const placeWorks = (
  records: Omit<WorkRecords, "titles">,
): PlacedWorks => {
  const { workOf, workOfBranch } = placeCalls({
    ...records,
    titles: new Map(),
  });

  return { workOf, workOfBranch };
};

/**
 * 한 프로젝트의 행동만 받는다. `calls`는 때의 차례이고 부른 번호가 겹치지 않는다.
 * 앞뒤 날로 이어지는지는 받은 행동 안에서만 안다. 읽지 않은 파일의 행동은 모른다.
 */
export const groupWorks = ({
  day,
  ...records
}: WorkRecords & {
  /** 끝은 들지 않는다. */
  day: Day;
}): PlacedWorks & { works: Work[] } => {
  const { placed, workOf, workOfBranch } = placeCalls(records);
  const byWork = Map.groupBy(placed, ({ work }) => work.key);
  const inDay = placed.filter(
    ({ atMs }) => atMs >= day.fromMs && atMs < day.toMs,
  );
  const dayKeys = new Set(inDay.map(({ work }) => work.key));

  return {
    workOf,
    workOfBranch,
    works: [...dayKeys].flatMap((key) => {
      const own = byWork.get(key) ?? [];

      return own.slice(0, 1).map(({ work }) => ({
        ...work,
        continuesBefore: own.some(({ atMs }) => atMs < day.fromMs),
        continuesAfter: own.some(({ atMs }) => atMs >= day.toMs),
      }));
    }),
  };
};
