import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readActionSource } from "./action-source.ts";
import { readBlockedResults } from "./blocked-results.ts";
import { checkFolders, type Config, realPathOf } from "./config.ts";
import type {
  ActionSourceResponse,
  ActivityResponse,
  ApiError,
  ChangeEvent,
  DayResponse,
  FolderKey,
  PeriodDays,
  PeriodResponse,
  ProjectsResponse,
  RuleDetailResponse,
  RuleReasonsResponse,
  RulesResponse,
  SceneSourceResponse,
  SessionPlacesResponse,
  StatusResponse,
  WorkStagesResponse,
} from "./contract.ts";
import { createDayReader, createProjectFinder, isDay } from "./day-routes.ts";
import { type Logs, measuredOf, readLogs } from "./logs.ts";
import { readRuleReasons } from "./reason-source.ts";
import {
  createRuleReader,
  type Period,
  rangeOfPeriod,
  type RuleScope,
} from "./rule-records.ts";
import { readSceneSource } from "./scene-source.ts";
import { firstFound, mapInBatches } from "./sources/file-memory.ts";
import { fieldsOf, numberOf, parseJson } from "./sources/log-lines.ts";
import { findCheckout } from "./sources/main-clone.ts";
import {
  createRecordWatch,
  findTouched,
  lookAtRecords,
} from "./sources/record-watch.ts";
import { findRepoRoot } from "./sources/rule-files.ts";
import {
  findStartFolder,
  openSessionIndex,
  type SessionIndex,
} from "./sources/session-index.ts";
import { findSessionFiles, findSubagentFiles } from "./sources/session-log.ts";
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
    rules: ReturnType<typeof createRuleReader>;
    projects: ReturnType<typeof createProjectFinder>;
    watch: ReturnType<typeof createRecordWatch>;
    isReadingAhead: () => boolean;
  };

type Body =
  | StatusResponse
  | RulesResponse
  | RuleDetailResponse
  | RuleReasonsResponse
  | SceneSourceResponse
  | ActionSourceResponse
  | ProjectsResponse
  | SessionPlacesResponse
  | DayResponse
  | PeriodResponse
  | ActivityResponse
  | WorkStagesResponse
  | ApiError;

type Unmeasured =
  | Omit<RulesResponse, "measured">
  | Omit<RuleDetailResponse, "measured">
  | Omit<ProjectsResponse, "measured">
  | Omit<SessionPlacesResponse, "measured">
  | Omit<DayResponse, "measured">
  | Omit<PeriodResponse, "measured">
  | Omit<ActivityResponse, "measured">
  | Omit<WorkStagesResponse, "measured">;

type Asked = Context & { query: URLSearchParams };

type Route = {
  /** 서버 로그에 쓰는 경로의 꼴이다. */
  shape: string;
  path: RegExp;
  /** `params`는 `path`의 묶음 차례다. */
  answer: (asked: Asked, ...params: string[]) => Promise<Response>;
};

const ERROR_STATUS = {
  "bad-request": 400,
  "not-found": 404,
  unreadable: 500,
} as const satisfies Partial<Record<ApiError["error"], number>>;

const json = (body: Body, status = 200) => Response.json(body, { status });

const refuse = (error: keyof typeof ERROR_STATUS) =>
  json({ error }, ERROR_STATUS[error]);

const hasKnownLines = async (
  { ruleLog, hookLog, sessionFiles }: Logs,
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
  logs: Logs,
): Promise<StatusResponse["folders"]> => {
  const { problem } = index.state();
  const folders = await checkFolders({
    config,
    repoRoots: dataRepoRoots,
    hasKnownLines: (key) => hasKnownLines(logs, index, key),
  });

  return folders.map((folder) =>
    folder.key === "data" && problem !== null
      ? { ...folder, state: problem }
      : folder,
  );
};

const answerStatus = async (context: Context) => {
  const [logs, workLog] = await Promise.all([
    readLogs(context.config),
    readWorkLog(context.config.workLogFile),
  ]);
  const { ruleLog, hookLog } = logs;
  const gaps = await context.rules.readGaps(logs);
  const readAt = context.now().toISOString();

  return json({
    folders: await readFolders(context, logs),
    brokenLines:
      ruleLog.brokenLines + hookLog.brokenLines + workLog.brokenLines,
    unreadKinds: ruleLog.unreadKinds,
    widerHookLines: hookLog.widerLines,
    outsideHookLines: hookLog.outsideLines,
    ...gaps,
    unreadableFiles: [
      { key: "rule-log" as const, files: ruleLog.unreadableFiles },
      { key: "hook-log" as const, files: hookLog.unreadableFiles },
    ].filter(({ files }) => files > 0),
    reading: context.isReadingAhead(),
    readAt,
    records: {
      known: KNOWN_RECORDS_VERSION,
      found: await readRecordsVersion(context.config.harnessDir),
    },
    index: context.index.state(),
  });
};

const answerText = (
  source:
    | SceneSourceResponse
    | ActionSourceResponse
    | RuleReasonsResponse
    | keyof typeof ERROR_STATUS,
) => {
  if (typeof source === "string") return refuse(source);

  const response = json(source);
  response.headers.set("Cache-Control", "no-store");

  return response;
};

const answerSceneSource = async (
  { config, now, index }: Context,
  call: string,
) => {
  const file = index.fileOf(call);
  if (file !== null) await index.refresh([file]);
  const logs = await readLogs(config);

  return answerText(
    await readSceneSource(logs, call, now, readBlockedResults(logs, index)),
  );
};

const answerActionSource = async ({ index }: Context, call: string) => {
  const file = index.fileOf(call);

  return answerText(
    file === null ? "not-found" : await readActionSource(file, call),
  );
};

/** 기록을 세는 답은 모두 같은 기록에서 읽고 같은 잰 때를 붙인다. */
const answerMeasured = async (
  { config, now }: Context,
  read: (logs: Logs) => Promise<Unmeasured | keyof typeof ERROR_STATUS>,
) => {
  const logs = await readLogs(config);
  const found = await read(logs);
  if (typeof found === "string") return refuse(found);

  return json({ ...found, measured: measuredOf(logs, now()) });
};

const PERIOD_DAYS = new Map<string, PeriodDays>([
  ["1", 1],
  ["7", 7],
  ["30", 30],
]);

/** 꼴이 틀리면 `null`이다. */
const periodOf = (daysText: string, lastDay: string): Period | null => {
  const days = PERIOD_DAYS.get(daysText);

  return days !== undefined && isDay(lastDay) ? { days, lastDay } : null;
};

/** 쿼리의 꼴이 틀리면 `null`이다. */
const scopeOf = (query: URLSearchParams): RuleScope | null => {
  const project = query.get("project");
  const days = query.get("days");
  const lastDay = query.get("lastDay");
  if (days === null && lastDay === null) return { project, period: null };

  const period = periodOf(days ?? "", lastDay ?? "");

  return period && { project, period };
};

const answerScoped = async (
  asked: Asked,
  read: (
    logs: Logs,
    scope: RuleScope,
  ) => Promise<Unmeasured | keyof typeof ERROR_STATUS>,
) => {
  const scope = scopeOf(asked.query);

  return scope === null
    ? refuse("bad-request")
    : answerMeasured(asked, (logs) => read(logs, scope));
};

const answerRules = (asked: Asked) =>
  answerScoped(asked, asked.rules.readRules);

const answerRule = (asked: Asked, id: string) =>
  answerScoped(asked, (logs, scope) => asked.rules.readRule(logs, scope, id));

const answerReasons = async ({ config, query }: Asked, id: string) => {
  const scope = scopeOf(query);
  if (scope === null) return refuse("bad-request");

  return answerText(
    await readRuleReasons(
      await readLogs(config),
      id,
      rangeOfPeriod(scope.period),
    ),
  );
};

const answerHook = (asked: Asked, name: string) =>
  answerScoped(asked, (logs, scope) => asked.rules.readHook(logs, scope, name));

const answerUnknownHook = (asked: Asked) =>
  answerScoped(asked, (logs, scope) =>
    asked.rules.readUnnamedHook(logs, scope, "hook-unknown"),
  );

const answerOutsideHook = (asked: Asked) =>
  answerScoped(asked, (logs, scope) =>
    asked.rules.readUnnamedHook(logs, scope, "hook-outside"),
  );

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

const answerPeriod = async (
  context: Context,
  project: string,
  daysText: string,
  lastDay: string,
) => {
  const period = periodOf(daysText, lastDay);

  return period === null
    ? refuse("bad-request")
    : answerMeasured(context, (logs) =>
        context.days.readPeriod(logs, project, period.days, period.lastDay),
      );
};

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
    shape: "/api/rules/rule/:id/reasons",
    path: /^\/api\/rules\/rule\/([^/]+)\/reasons$/,
    answer: answerReasons,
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
    shape: "/api/rules/hook-outside",
    path: /^\/api\/rules\/hook-outside$/,
    answer: answerOutsideHook,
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
    shape: "/api/projects/:project/periods/:days/:lastDay",
    path: /^\/api\/projects\/([^/]+)\/periods\/([^/]+)\/([^/]+)$/,
    answer: answerPeriod,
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
  { pathname, searchParams }: URL,
  route: Route | undefined,
  prepare: () => Promise<Context>,
): Promise<Response> => {
  if (method !== "GET") return refuse("bad-request");
  if (route === undefined) return refuse("not-found");

  const encoded = route.path.exec(pathname)?.slice(1) ?? [];
  const params = encoded.flatMap((text) => decode(text) ?? []);

  return params.length < encoded.length
    ? refuse("bad-request")
    : route.answer({ ...(await prepare()), query: searchParams }, ...params);
};

const handle = async (
  { url, method }: Request,
  prepare: () => Promise<Context>,
): Promise<Response | null> => {
  const address = new URL(url);
  const { pathname } = address;
  if (!pathname.startsWith("/api/")) return null;

  const startedAt = performance.now();
  const route = ROUTES.find(({ path }) => path.test(pathname));

  try {
    return await answerApi(method, address, route, prepare);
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
      rules: createRuleReader({ ...deps, index: opened.index, days }),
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
