import { access } from "node:fs/promises";
import { basename } from "node:path";
import { checkFolders, type Config, isInside } from "./config.ts";
import type {
  ApiError,
  FolderKey,
  Measured,
  RuleDetailResponse,
  RulesResponse,
  SceneSourceResponse,
  StatusResponse,
} from "./contract.ts";
import {
  blockedByRepo,
  buildHookRows,
  createHookOf,
} from "./model/hook-rows.ts";
import { orderRows, type RepoOf, type SessionFacts } from "./model/rows.ts";
import { buildRuleRows } from "./model/rule-rows.ts";
import { buildScenes, patternCounts } from "./model/scenes.ts";
import {
  createFileMemory,
  type FileMemory,
  mapInBatches,
} from "./sources/file-memory.ts";
import { readHookLog } from "./sources/hook-log.ts";
import {
  findRepoRoot,
  readRuleFiles,
  type RepoRules,
} from "./sources/rule-files.ts";
import { readRuleLog } from "./sources/rule-log.ts";
import {
  findSessionFiles,
  findSubagentFiles,
  readCallSource,
  readSession,
  readStartFolder,
  type SessionEvents,
} from "./sources/session-log.ts";

type Deps = { config: Config; home: string; now: () => Date };
type Context = Deps & { memory: FileMemory<SessionEvents> };

type Logs = Awaited<ReturnType<typeof readLogs>>;
type Records = Awaited<ReturnType<typeof readRecords>>;
type Model = ReturnType<typeof buildModel>;

type Body =
  | StatusResponse
  | RulesResponse
  | RuleDetailResponse
  | SceneSourceResponse
  | ApiError;

type Route = {
  /** 서버 로그에 쓰는 경로의 꼴이다. */
  shape: string;
  path: RegExp;
  answer: (context: Context, param: string) => Promise<Response>;
};

const ERROR_STATUS = {
  "bad-request": 400,
  "not-found": 404,
  unreadable: 500,
} as const satisfies Partial<Record<ApiError["error"], number>>;

const json = (body: Body, status = 200) => Response.json(body, { status });

const refuse = (error: keyof typeof ERROR_STATUS) =>
  json({ error }, ERROR_STATUS[error]);

const readLogs = async (config: Config) => {
  const [ruleLog, hookLog, sessionFiles] = await Promise.all([
    readRuleLog(config.ruleLogDir),
    readHookLog(config.hookLogDir),
    findSessionFiles(config.sessionLogDir),
  ]);

  return { ruleLog, hookLog, sessionFiles };
};

type Session = {
  id: string;
  startFolder: string | null;
  test: boolean;
  /** 세션 파일과 서브에이전트의 파일마다 하나다. 막힌 적이 없거나 행동을 읽지 않았으면 비어 있다. */
  files: SessionEvents[];
};

type BlockedFiles = Map<string, SessionEvents[]>;

const readBlockedFiles = async (
  { ruleLog, sessionFiles }: Logs,
  memory: FileMemory<SessionEvents>,
): Promise<BlockedFiles> => {
  const blocked = new Set(ruleLog.denies.map(({ session }) => session));
  const sessions = await mapInBatches(
    [...sessionFiles].filter(([id]) => blocked.has(id)),
    async ([id, file]) => ({
      id,
      paths: [file, ...(await findSubagentFiles(file))],
    }),
  );
  const read = await memory.readAll(sessions.flatMap(({ paths }) => paths));

  return new Map(
    sessions.map(({ id, paths }) => [
      id,
      paths.flatMap((path) => read.get(path) ?? []),
    ]),
  );
};

const readSessions = (
  { ruleLog, hookLog, sessionFiles }: Logs,
  blockedFiles: BlockedFiles,
  tempRoots: string[],
): Promise<Session[]> => {
  const { denies, judgments, loads } = ruleLog;
  const named = new Set(
    [...denies, ...judgments, ...loads, ...hookLog.lines].flatMap(
      ({ session }) => session ?? [],
    ),
  );
  const files = [...sessionFiles].filter(([id]) => named.has(id));

  return mapInBatches(files, async ([id, file]) => {
    const startFolder = await readStartFolder(file);

    return {
      id,
      startFolder,
      test:
        startFolder !== null &&
        tempRoots.some((root) => isInside(startFolder, root)),
      files: blockedFiles.get(id) ?? [],
    };
  });
};

const factsOf = (sessions: Session[]): SessionFacts =>
  new Map(
    sessions
      .filter(({ startFolder }) => startFolder !== null)
      .map(({ id, test, files }) => [
        id,
        {
          test,
          messageOf: new Map(
            files
              .flatMap(({ events }) => events)
              .flatMap((event) =>
                event.kind === "call"
                  ? [[event.call, event.message] as const]
                  : [],
              ),
          ),
        },
      ]),
  );

const isThere = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

const readRepos = async (sessions: Session[], home: string) => {
  const startFolders = new Set(
    sessions.flatMap(({ startFolder, test }) =>
      startFolder === null || test ? [] : startFolder,
    ),
  );
  const found = await mapInBatches([...startFolders], async (startFolder) => {
    const root = await findRepoRoot(startFolder, home);

    return {
      startFolder,
      root,
      isGone: root === null && !(await isThere(startFolder)),
    };
  });
  const roots = [...new Set(found.flatMap(({ root }) => root ?? []))];
  const read = await mapInBatches(roots, async (root) => ({
    root,
    rules: await readRuleFiles(root),
  }));

  return {
    roots,
    rootOf: new Map(found.map(({ startFolder, root }) => [startFolder, root])),
    rules: read.flatMap(({ rules }): RepoRules[] => (rules ? [rules] : [])),
    unreadable: [
      ...new Set([
        ...found
          .filter(({ isGone }) => isGone)
          .map(({ startFolder }) => basename(startFolder)),
        ...read
          .filter(({ rules }) => rules === null)
          .map(({ root }) => basename(root)),
      ]),
    ].sort(),
  };
};

const readRecords = async (
  { config, home }: Deps,
  logs: Logs,
  blockedFiles: BlockedFiles,
) => {
  const sessions = await readSessions(logs, blockedFiles, config.tempRoots);
  for (const { kind, lines } of logs.ruleLog.unreadKinds) {
    console.log(`읽지 않는 종류: ${kind} ${lines}줄`);
  }

  return { ...logs, sessions, repos: await readRepos(sessions, home) };
};

const createRepoOf = ({ sessions, repos }: Records): RepoOf => {
  const repoBySession = new Map(
    sessions.flatMap(({ id, startFolder }) => {
      const root = startFolder === null ? null : repos.rootOf.get(startFolder);

      return root ? [[id, basename(root)] as const] : [];
    }),
  );

  return ({ session, repo }) =>
    (session === null ? undefined : repoBySession.get(session)) ?? repo;
};

const measuredOf = ({ ruleLog, hookLog }: Records, now: Date): Measured => {
  const byTime = (times: (string | null)[]) =>
    times
      .flatMap((time) => time ?? [])
      .sort((a, b) => Date.parse(a) - Date.parse(b));

  return {
    from: byTime([ruleLog.first, hookLog.first])[0] ?? null,
    to: byTime([ruleLog.last, hookLog.last]).at(-1) ?? null,
    readAt: now.toISOString(),
  };
};

const buildModel = (records: Records, now: Date) => {
  const { ruleLog, hookLog, sessions, repos } = records;
  const { denies, judgments, loads } = ruleLog;
  const facts = factsOf(sessions);
  const repoOf = createRepoOf(records);
  const hooks = buildHookRows({
    denies,
    hookLines: hookLog.lines,
    sessions: facts,
    hasRuleLog: ruleLog.first !== null,
    now,
  });
  const rules = buildRuleRows({
    judgments,
    loads,
    repoRules: repos.rules,
    sessions: facts,
    repoOf,
  });

  return {
    records,
    facts,
    repoOf,
    hooks,
    rules,
    now,
    measured: measuredOf(records, now),
  };
};

const readModel = async (context: Context) => {
  const logs = await readLogs(context.config);
  const blockedFiles = await readBlockedFiles(logs, context.memory);

  return buildModel(
    await readRecords(context, logs, blockedFiles),
    context.now(),
  );
};

/** 세션의 행동을 읽지 않는다. 상태는 행동을 다 읽기 전에도 답한다. */
const readModelWithoutEvents = async (context: Context) => {
  const logs = await readLogs(context.config);

  return buildModel(await readRecords(context, logs, new Map()), context.now());
};

/** 앞의 파일부터 하나씩 읽다가 값이 나오면 멈춘다. */
const firstFound = async (
  files: string[],
  read: (file: string) => Promise<string | null>,
): Promise<string | null> => {
  const [file, ...rest] = files;
  if (file === undefined) return null;

  return (await read(file)) ?? firstFound(rest, read);
};

const hasKnownLines = async (
  { ruleLog, hookLog, sessionFiles }: Records,
  key: FolderKey,
): Promise<boolean> => {
  switch (key) {
    case "rule-log":
      return ruleLog.first !== null;
    case "hook-log":
      return hookLog.first !== null;
    case "session-log":
      return (
        (await firstFound([...sessionFiles.values()], readStartFolder)) !== null
      );
    case "data":
      return true;
  }
};

const answerStatus = async (context: Context) => {
  const { records, hooks, rules, measured } =
    await readModelWithoutEvents(context);
  const { ruleLog, hookLog, repos } = records;

  return json({
    folders: await checkFolders({
      config: context.config,
      repoRoots: repos.roots,
      hasKnownLines: (key) => hasKnownLines(records, key),
    }),
    brokenLines: ruleLog.brokenLines + hookLog.brokenLines,
    unreadKinds: ruleLog.unreadKinds,
    widerHookLines: hookLog.widerLines,
    undividedLines: hooks.undividedLines + rules.undividedLines,
    unreadableRepos: repos.unreadable,
    offListHooks: hooks.offListHooks,
    unreadableFiles: [
      { key: "rule-log" as const, files: ruleLog.unreadableFiles },
      { key: "hook-log" as const, files: hookLog.unreadableFiles },
    ].filter(({ files }) => files > 0),
    reading: context.memory.isReading(),
    readAt: measured.readAt,
  });
};

const answerRules = async (context: Context) => {
  const { hooks, rules, measured } = await readModel(context);

  return json({
    rows: orderRows([...hooks.rows, ...rules.rows]),
    judgments: rules.totals,
    measured,
  });
};

const answerRule = async (context: Context, id: string) => {
  const { rules, measured } = await readModel(context);
  const row = rules.rows.find((rule) => rule.id === id);
  const counts = rules.details.get(id);
  if (row === undefined || counts === undefined) return refuse("not-found");

  return json({
    row,
    scenes: [],
    ...counts,
    patterns: null,
    fixedAt: "unknown",
    measured,
  });
};

const hookScenes = ({ records, facts, repoOf, now }: Model, id: string) => {
  const { ruleLog, hookLog, sessions } = records;
  const rowOf = createHookOf({
    denies: ruleLog.denies,
    hookLines: hookLog.lines,
  });
  const denies = ruleLog.denies.filter((deny) => rowOf(deny) === id);

  return {
    denies,
    patterns: patternCounts({ denies, rowOf, facts }),
    scenes: buildScenes({
      denies,
      rowOf,
      sessions: new Map(sessions.map(({ id: key, files }) => [key, files])),
      facts,
      denyOfCall: Map.groupBy(
        ruleLog.denies.filter(({ call }) => call !== null),
        ({ call }) => call ?? "",
      ),
      now,
    }).map((scene) => ({ ...scene, repo: repoOf(scene) })),
  };
};

const NOT_FOR_HOOKS = {
  judgments: null,
  rates: null,
  fixedAt: "unknown",
} as const satisfies Partial<RuleDetailResponse>;

const answerHook = async (context: Context, name: string) => {
  const model = await readModel(context);
  const { hooks, facts, repoOf, measured } = model;
  const row = hooks.rows.find(({ kind, id }) => kind === "hook" && id === name);
  if (row === undefined) return refuse("not-found");

  const { denies, patterns, scenes } = hookScenes(model, name);

  return json({
    ...NOT_FOR_HOOKS,
    pairs: [],
    row,
    scenes,
    byRepo: blockedByRepo({ denies, sessions: facts, repoOf }),
    patterns,
    measured,
  });
};

const answerUnknownHook = async (context: Context) => {
  const model = await readModel(context);
  const row = model.hooks.rows.find(({ kind }) => kind === "hook-unknown");
  if (row === undefined) return refuse("not-found");

  return json({
    ...NOT_FOR_HOOKS,
    pairs: [],
    row,
    scenes: hookScenes(model, row.id).scenes,
    byRepo: [],
    patterns: null,
    measured: model.measured,
  });
};

const answerSource = async ({ config }: Context, call: string) => {
  const { ruleLog, sessionFiles } = await readLogs(config);
  const deny = ruleLog.denies.find((line) => line.call === call);
  if (deny === undefined) return refuse("not-found");

  const file =
    deny.session === null ? undefined : sessionFiles.get(deny.session);
  const files =
    file === undefined ? [] : [file, ...(await findSubagentFiles(file))];
  const text = await firstFound(files, (path) => readCallSource(path, call));

  return text === null ? refuse("unreadable") : json({ call, text });
};

const ROUTES: Route[] = [
  { shape: "/api/status", path: /^\/api\/status$/, answer: answerStatus },
  { shape: "/api/rules", path: /^\/api\/rules$/, answer: answerRules },
  {
    shape: "/api/rules/rule/:id",
    path: /^\/api\/rules\/rule\/([^/]+)$/,
    answer: answerRule,
  },
  {
    shape: "/api/rules/hook/:name",
    path: /^\/api\/rules\/hook\/([^/]+)$/,
    answer: answerHook,
  },
  {
    shape: "/api/rules/hook-unknown",
    path: /^\/api\/rules\/hook-unknown$/,
    answer: answerUnknownHook,
  },
  {
    shape: "/api/scenes/:call/source",
    path: /^\/api\/scenes\/([^/]+)\/source$/,
    answer: answerSource,
  },
];

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
};

const answerApi = (
  method: string,
  pathname: string,
  route: Route | undefined,
  context: Context,
): Response | Promise<Response> => {
  if (method !== "GET") return refuse("bad-request");
  if (route === undefined) return refuse("not-found");

  const param = decode(route.path.exec(pathname)?.[1] ?? "");

  return param === null ? refuse("bad-request") : route.answer(context, param);
};

const handle = async (
  { url, method }: Request,
  context: Context,
): Promise<Response | null> => {
  const { pathname } = new URL(url);
  if (!pathname.startsWith("/api/")) return null;

  const startedAt = performance.now();
  const route = ROUTES.find(({ path }) => path.test(pathname));

  try {
    return await answerApi(method, pathname, route, context);
  } finally {
    const took = Math.round(performance.now() - startedAt);
    console.log(`${route?.shape ?? "/api/*"} ${took}ms`);
  }
};

const readAhead = async ({ config, memory }: Context) => {
  try {
    await readBlockedFiles(await readLogs(config), memory);
  } catch (error) {
    // 예외의 메시지에는 경로가 들 수 있다.
    console.error(error instanceof Error ? error.name : typeof error);
  }
};

export const createPlayback = (
  deps: Deps,
): {
  handle: (request: Request) => Promise<Response | null>;
  /** 막힌 세션의 행동을 메모리에 읽어 둔다. 던지지 않는다. */
  readAhead: () => Promise<void>;
} => {
  const context = { ...deps, memory: createFileMemory(readSession) };

  return {
    handle: (request) => handle(request, context),
    readAhead: () => readAhead(context),
  };
};
