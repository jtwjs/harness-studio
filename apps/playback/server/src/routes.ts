import { access, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { readActionSource } from "./action-source.ts";
import { checkFolders, type Config, isInside, realPathOf } from "./config.ts";
import type {
  ActionSourceResponse,
  ActivityResponse,
  ApiError,
  ChangeEvent,
  DayResponse,
  FolderKey,
  Measured,
  ProjectsResponse,
  RuleDetailResponse,
  RulesResponse,
  SceneSourceResponse,
  SessionPlacesResponse,
  StatusResponse,
  WorkStagesResponse,
} from "./contract.ts";
import { createDayReader, createProjectFinder, isDay } from "./day-routes.ts";
import {
  blockedByRepo,
  buildHookRows,
  createHookOf,
} from "./model/hook-rows.ts";
import { orderRows, type RepoOf, type SessionFacts } from "./model/rows.ts";
import { buildRuleRows } from "./model/rule-rows.ts";
import { buildScenes, groupByCall, patternCounts } from "./model/scenes.ts";
import { readSceneSource } from "./scene-source.ts";
import { firstFound, mapInBatches } from "./sources/file-memory.ts";
import { readHookLog } from "./sources/hook-log.ts";
import { fieldsOf, numberOf, parseJson } from "./sources/log-lines.ts";
import { findCheckout } from "./sources/main-clone.ts";
import {
  createRecordWatch,
  findTouched,
  lookAtRecords,
} from "./sources/record-watch.ts";
import { withoutRemovedHooks } from "./sources/removed-hooks.ts";
import {
  findRepoRoot,
  readRuleFiles,
  type RepoRules,
} from "./sources/rule-files.ts";
import { readRuleLog } from "./sources/rule-log.ts";
import {
  findStartFolder,
  openSessionIndex,
  type SessionIndex,
} from "./sources/session-index.ts";
import {
  findSessionFiles,
  findSubagentFiles,
  type SessionEvents,
} from "./sources/session-log.ts";
import { readWorkLog } from "./sources/work-log.ts";

const KNOWN_RECORDS_VERSION = 3;
const LOOK_EVERY_MS = 1000;

type Deps = {
  config: Config;
  home: string;
  now: () => Date;
  /** 기록을 다시 보기까지의 기다림이다. 없으면 1초다. */
  wait?: () => Promise<void>;
};
type OpenedIndex = {
  index: SessionIndex;
  /** 자료 폴더를 품은 레포다. 색인을 열 때 본 값이다. */
  dataRepoRoots: string[];
};
type Context = Deps &
  OpenedIndex & {
    days: ReturnType<typeof createDayReader>;
    projects: ReturnType<typeof createProjectFinder>;
    watch: ReturnType<typeof createRecordWatch>;
    isReadingAhead: () => boolean;
  };

type Logs = Awaited<ReturnType<typeof readLogs>>;
type Records = Awaited<ReturnType<typeof readRecords>>;
type Model = ReturnType<typeof buildModel>;

type Body =
  | StatusResponse
  | RulesResponse
  | RuleDetailResponse
  | SceneSourceResponse
  | ActionSourceResponse
  | ProjectsResponse
  | SessionPlacesResponse
  | DayResponse
  | ActivityResponse
  | WorkStagesResponse
  | ApiError;

type Unmeasured =
  | Omit<ProjectsResponse, "measured">
  | Omit<SessionPlacesResponse, "measured">
  | Omit<DayResponse, "measured">
  | Omit<ActivityResponse, "measured">
  | Omit<WorkStagesResponse, "measured">;

type Route = {
  /** 서버 로그에 쓰는 경로의 꼴이다. */
  shape: string;
  path: RegExp;
  /** `params`는 `path`의 묶음 차례다. */
  answer: (context: Context, ...params: string[]) => Promise<Response>;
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

  return { ...withoutRemovedHooks({ ruleLog, hookLog }), sessionFiles };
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
  index: SessionIndex,
): Promise<BlockedFiles> => {
  const blocked = new Set(ruleLog.denies.map(({ session }) => session));
  const sessions = await mapInBatches(
    [...sessionFiles].filter(([id]) => blocked.has(id)),
    async ([id, file]) => ({
      id,
      paths: [file, ...(await findSubagentFiles(file))],
    }),
  );
  await index.refresh(sessions.flatMap(({ paths }) => paths));

  return new Map(
    sessions.map(({ id, paths }) => [
      id,
      paths.flatMap((path) => index.eventsOf(path) ?? []),
    ]),
  );
};

const readSessions = (
  { ruleLog, hookLog, sessionFiles }: Logs,
  blockedFiles: BlockedFiles,
  { config: { tempRoots }, index }: Context,
): Promise<Session[]> => {
  const { denies, judgments, loads } = ruleLog;
  const named = new Set(
    [...denies, ...judgments, ...loads, ...hookLog.lines].flatMap(
      ({ session }) => session ?? [],
    ),
  );
  const files = [...sessionFiles].filter(([id]) => named.has(id));

  return mapInBatches(files, async ([id, file]) => {
    const startFolder = await findStartFolder(index, file);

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
  context: Context,
  logs: Logs,
  blockedFiles: BlockedFiles,
) => {
  const sessions = await readSessions(logs, blockedFiles, context);
  for (const { kind, lines } of logs.ruleLog.unreadKinds) {
    console.log(`읽지 않는 종류: ${kind} ${lines}줄`);
  }

  return { ...logs, sessions, repos: await readRepos(sessions, context.home) };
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

const measuredOf = (
  { ruleLog, hookLog }: Pick<Logs, "ruleLog" | "hookLog">,
  now: Date,
): Measured => {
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
  const blockedFiles = await readBlockedFiles(logs, context.index);

  return buildModel(
    await readRecords(context, logs, blockedFiles),
    context.now(),
  );
};

/** 상태는 행동을 다 읽기 전에도 답한다. */
const readModelWithoutEvents = async (context: Context) => {
  const logs = await readLogs(context.config);

  return buildModel(await readRecords(context, logs, new Map()), context.now());
};

const hasKnownLines = async (
  { ruleLog, hookLog, sessionFiles }: Records,
  index: SessionIndex,
  key: FolderKey,
): Promise<boolean> => {
  switch (key) {
    case "rule-log":
      return ruleLog.first !== null;
    case "hook-log":
      return hookLog.first !== null;
    case "session-log":
      return (
        (await firstFound([...sessionFiles.values()], (file) =>
          findStartFolder(index, file),
        )) !== null
      );
    case "data":
      return true;
  }
};

const readRecordsVersion = async (harnessDir: string | null) => {
  if (harnessDir === null) return null;

  const text = await readFile(join(harnessDir, "records.json"), "utf8").catch(
    () => "",
  );

  return numberOf(fieldsOf(parseJson(text)?.value).version);
};

/** 폴더가 레포나 기록 밖이어도 쓰지 못했을 수 있어, 색인을 연 결과를 따른다. */
const readFolders = async (
  { config, index, dataRepoRoots }: Context,
  records: Records,
): Promise<StatusResponse["folders"]> => {
  const { problem } = index.state();
  const folders = await checkFolders({
    config,
    repoRoots: dataRepoRoots,
    hasKnownLines: (key) => hasKnownLines(records, index, key),
  });

  return folders.map((folder) =>
    folder.key === "data" && problem !== null
      ? { ...folder, state: problem }
      : folder,
  );
};

const answerStatus = async (context: Context) => {
  const [{ records, hooks, rules, measured }, workLog] = await Promise.all([
    readModelWithoutEvents(context),
    readWorkLog(context.config.workLogFile),
  ]);
  const { ruleLog, hookLog, repos } = records;

  return json({
    folders: await readFolders(context, records),
    brokenLines:
      ruleLog.brokenLines + hookLog.brokenLines + workLog.brokenLines,
    unreadKinds: ruleLog.unreadKinds,
    widerHookLines: hookLog.widerLines,
    outsideHookLines: hookLog.outsideLines,
    undividedLines: hooks.undividedLines + rules.undividedLines,
    unreadableRepos: repos.unreadable,
    offListHooks: hooks.offListHooks,
    unreadableFiles: [
      { key: "rule-log" as const, files: ruleLog.unreadableFiles },
      { key: "hook-log" as const, files: hookLog.unreadableFiles },
    ].filter(({ files }) => files > 0),
    reading: context.isReadingAhead(),
    readAt: measured.readAt,
    records: {
      known: KNOWN_RECORDS_VERSION,
      found: await readRecordsVersion(context.config.harnessDir),
    },
    index: context.index.state(),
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
    nextCounts: null,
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

  const { scenes, nextCounts } = buildScenes({
    denies,
    rowOf,
    sessions: new Map(sessions.map(({ id: key, files }) => [key, files])),
    facts,
    denyOfCall: groupByCall(ruleLog.denies),
    now,
  });

  return {
    denies,
    patterns: patternCounts({ denies, rowOf, facts }),
    scenes: scenes.map((scene) => ({ ...scene, repo: repoOf(scene) })),
    nextCounts,
  };
};

const NOT_FOR_HOOKS = {
  violationRateByWork: null,
  fixedAt: "unknown",
} as const satisfies Partial<RuleDetailResponse>;

const answerHook = async (context: Context, name: string) => {
  const model = await readModel(context);
  const { hooks, facts, repoOf, measured } = model;
  const row = hooks.rows.find(({ kind, id }) => kind === "hook" && id === name);
  if (row === undefined) return refuse("not-found");

  const { denies, patterns, scenes, nextCounts } = hookScenes(model, name);

  return json({
    ...NOT_FOR_HOOKS,
    pairs: [],
    row,
    scenes,
    byRepo: blockedByRepo({ denies, sessions: facts, repoOf }),
    patterns,
    nextCounts,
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
    nextCounts: null,
    measured: model.measured,
  });
};

const answerText = (
  source:
    SceneSourceResponse | ActionSourceResponse | keyof typeof ERROR_STATUS,
) => {
  if (typeof source === "string") return refuse(source);

  const response = json(source);
  response.headers.set("Cache-Control", "no-store");

  return response;
};

const answerSceneSource = async ({ config, now }: Context, call: string) =>
  answerText(await readSceneSource(await readLogs(config), call, now));

const answerActionSource = async ({ index }: Context, call: string) => {
  const file = index.fileOf(call);

  return answerText(
    file === null ? "not-found" : await readActionSource(file, call),
  );
};

/** 세션의 자리로 세는 답은 모두 같은 기록에서 읽고 같은 잰 때를 붙인다. */
const answerMeasured = async (
  { config, now }: Context,
  read: (logs: Logs) => Promise<Unmeasured | keyof typeof ERROR_STATUS>,
) => {
  const logs = await readLogs(config);
  const found = await read(logs);
  if (typeof found === "string") return refuse(found);

  return json({ ...found, measured: measuredOf(logs, now()) });
};

const answerProjects = (context: Context) =>
  answerMeasured(context, async (logs) => {
    const projects = await context.days.readProjects(logs);

    return typeof projects === "string" ? projects : { projects };
  });

const answerPlaces = (context: Context) =>
  answerMeasured(context, context.days.readPlaces);

const answerDay = async (context: Context, project: string, day: string) =>
  isDay(day)
    ? answerMeasured(context, (logs) =>
        context.days.readDay(logs, project, day),
      )
    : refuse("bad-request");

const answerActivity = async (
  context: Context,
  project: string,
  day: string,
) =>
  isDay(day)
    ? answerMeasured(context, (logs) =>
        context.days.readActivity(logs, project, day),
      )
    : refuse("bad-request");

const answerWorkStages = (context: Context, project: string, work: string) =>
  answerMeasured(context, (logs) =>
    context.days.readWorkStages(logs, project, work),
  );

const eventText = (event: ChangeEvent) =>
  `event: change\ndata: ${JSON.stringify(event)}\n\n`;

const answerEvents = ({ watch }: Context) => {
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => {
      controller.enqueue(encoder.encode(": open\n\n"));
      stop = watch.listen((projects) => {
        controller.enqueue(encoder.encode(eventText({ projects })));
      });
    },
    cancel: () => {
      stop();
    },
  });

  return Promise.resolve(
    new Response(body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
      },
    }),
  );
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
    answer: answerSceneSource,
  },
  {
    shape: "/api/actions/:call/source",
    path: /^\/api\/actions\/([^/]+)\/source$/,
    answer: answerActionSource,
  },
  {
    shape: "/api/projects",
    path: /^\/api\/projects$/,
    answer: answerProjects,
  },
  {
    shape: "/api/session-places",
    path: /^\/api\/session-places$/,
    answer: answerPlaces,
  },
  {
    shape: "/api/projects/:project/days/:day",
    path: /^\/api\/projects\/([^/]+)\/days\/([^/]+)$/,
    answer: answerDay,
  },
  {
    shape: "/api/projects/:project/activity/:day",
    path: /^\/api\/projects\/([^/]+)\/activity\/([^/]+)$/,
    answer: answerActivity,
  },
  {
    shape: "/api/projects/:project/works/:work/stages",
    path: /^\/api\/projects\/([^/]+)\/works\/([^/]+)\/stages$/,
    answer: answerWorkStages,
  },
  { shape: "/api/events", path: /^\/api\/events$/, answer: answerEvents },
];

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
};

const answerApi = async (
  method: string,
  pathname: string,
  route: Route | undefined,
  prepare: () => Promise<Context>,
): Promise<Response> => {
  if (method !== "GET") return refuse("bad-request");
  if (route === undefined) return refuse("not-found");

  const encoded = route.path.exec(pathname)?.slice(1) ?? [];
  const params = encoded.flatMap((text) => decode(text) ?? []);

  return params.length < encoded.length
    ? refuse("bad-request")
    : route.answer(await prepare(), ...params);
};

const handle = async (
  { url, method }: Request,
  prepare: () => Promise<Context>,
): Promise<Response | null> => {
  const { pathname } = new URL(url);
  if (!pathname.startsWith("/api/")) return null;

  const startedAt = performance.now();
  const route = ROUTES.find(({ path }) => path.test(pathname));

  try {
    return await answerApi(method, pathname, route, prepare);
  } finally {
    const took = Math.round(performance.now() - startedAt);
    console.log(`${route?.shape ?? "/api/*"} ${took}ms`);
  }
};

/** 규칙만 있고 `.git`이 없는 폴더도 레포로 본다. */
const findReposAround = async (folder: string, home: string) => {
  const found = await Promise.all([
    findCheckout(folder, home),
    findRepoRoot(folder, home),
  ]);

  return found.flatMap((root) => root ?? []);
};

const openIndex = async ({ config, home }: Deps): Promise<OpenedIndex> => {
  const dataRepoRoots = await findReposAround(realPathOf(config.dataDir), home);
  const index = await openSessionIndex({ config, repoRoots: dataRepoRoots });

  return { index, dataRepoRoots };
};

/** 한 번만 만들어 함께 쓴다. 실패하면 다음에 다시 만든다. */
const shareOnce = <Value>(make: () => Promise<Value>) => {
  let shared: Promise<Value> | null = null;

  return (): Promise<Value> => {
    shared ??= make().catch((error: unknown) => {
      shared = null;
      throw error;
    });

    return shared;
  };
};

const withoutThrowing = async (run: () => Promise<void>) => {
  try {
    await run();
  } catch (error) {
    // 예외의 메시지에는 경로가 들 수 있다.
    console.error(error instanceof Error ? error.name : typeof error);
  }
};

const indexAll = async ({ config, index }: Context) => {
  const sessionFiles = await findSessionFiles(config.sessionLogDir);
  const files = await mapInBatches([...sessionFiles.values()], async (file) => [
    file,
    ...(await findSubagentFiles(file)),
  ]);
  await index.refreshAll(files.flat());
};

export const createPlayback = (
  deps: Deps,
): {
  handle: (request: Request) => Promise<Response | null>;
  /** 던지지 않는다. */
  readAhead: () => Promise<void>;
} => {
  let isReadingAhead = false;
  const prepare = shareOnce(async (): Promise<Context> => {
    const opened = await openIndex(deps);
    const days = createDayReader({ ...deps, index: opened.index });
    const projects = createProjectFinder(async () =>
      days.readSessionProjects(await readLogs(deps.config)),
    );

    return {
      ...deps,
      ...opened,
      days,
      projects,
      watch: createRecordWatch({
        look: () => lookAtRecords(deps),
        projectsOf: async (changes) =>
          projects.findProjectsOf(await findTouched(deps, changes)),
        wait: deps.wait ?? (() => Bun.sleep(LOOK_EVERY_MS)),
      }),
      isReadingAhead: () => isReadingAhead,
    };
  });

  return {
    handle: (request) => handle(request, prepare),
    readAhead: () =>
      withoutThrowing(async () => {
        isReadingAhead = true;
        try {
          await indexAll(await prepare());
        } finally {
          isReadingAhead = false;
        }
        const { watch, projects } = await prepare();
        watch.announce(await projects.findAll());
      }),
  };
};
