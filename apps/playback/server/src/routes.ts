import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readActionSource } from "./action-source.ts";
import { readBlockedResults } from "./blocked-results.ts";
import { checkFolders, type Config, realPathOf } from "./config.ts";
import type {
  ActionSourceResponse,
  ActivityResponse,
  ApiError,
  ChangeAddedResponse,
  ChangeEvent,
  DashboardResponse,
  DayResponse,
  FoundProjectsResponse,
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
import { createDashboardReader } from "./dashboard-source.ts";
import { createDayReader, createProjectFinder, isDay } from "./day-routes.ts";
import {
  createIndexSync,
  type IndexSync,
  withoutThrowing,
} from "./index-sync.ts";
import { createRecordReader, type Logs, measuredOf } from "./logs.ts";
import { dayKey } from "./model/hook-rows.ts";
import { changeAdded, readChange, readPicks } from "./project-picks.ts";
import { readRuleReasons } from "./reason-source.ts";
import {
  createRuleReader,
  type Period,
  rangeOfPeriod,
  type RuleScope,
} from "./rule-records.ts";
import { readSceneSource } from "./scene-source.ts";
import { fieldsOf, numberOf, parseJson } from "./sources/log-lines.ts";
import { findCheckout } from "./sources/main-clone.ts";
import {
  createProjectList,
  type ProjectList,
  projectListFileOf,
} from "./sources/project-list.ts";
import {
  createRecordWatch,
  findTouched,
  lookAtRecords,
} from "./sources/record-watch.ts";
import { findRepoRoot } from "./sources/rule-files.ts";
import {
  openSessionIndex,
  type SessionIndex,
} from "./sources/session-index.ts";
import { sessionOfFile } from "./sources/session-log.ts";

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
    readRecords: ReturnType<typeof createRecordReader>;
    projectList: ProjectList;
    days: ReturnType<typeof createDayReader>;
    dashboard: ReturnType<typeof createDashboardReader>;
    rules: ReturnType<typeof createRuleReader>;
    watch: ReturnType<typeof createRecordWatch>;
    sync: IndexSync;
    isReading: () => boolean;
  };

type Body =
  | StatusResponse
  | RulesResponse
  | RuleDetailResponse
  | RuleReasonsResponse
  | SceneSourceResponse
  | ActionSourceResponse
  | ProjectsResponse
  | FoundProjectsResponse
  | ChangeAddedResponse
  | SessionPlacesResponse
  | DayResponse
  | PeriodResponse
  | ActivityResponse
  | WorkStagesResponse
  | DashboardResponse
  | ApiError;

type Unmeasured =
  | Omit<RulesResponse, "measured">
  | Omit<RuleDetailResponse, "measured">
  | Omit<ProjectsResponse, "measured">
  | Omit<FoundProjectsResponse, "measured">
  | Omit<SessionPlacesResponse, "measured">
  | Omit<DayResponse, "measured">
  | Omit<PeriodResponse, "measured">
  | Omit<ActivityResponse, "measured">
  | Omit<WorkStagesResponse, "measured">
  | Omit<DashboardResponse, "measured">;

type Asked = Context & { query: URLSearchParams; request: Request };

type Route = {
  method: "GET" | "POST";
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
  "projects-unreadable": 500,
  "projects-unsaved": 500,
} as const satisfies Partial<Record<ApiError["error"], number>>;

const json = (body: Body, status = 200) => Response.json(body, { status });

const refuse = (error: keyof typeof ERROR_STATUS) =>
  json({ error }, ERROR_STATUS[error]);

const readRecordsVersion = async (harnessDir: string | null) => {
  if (harnessDir === null) return null;

  const text = await readFile(join(harnessDir, "records.json"), "utf8").catch(
    () => "",
  );

  return numberOf(fieldsOf(parseJson(text)?.value).version);
};

/** 폴더가 레포나 기록 밖이어도 쓰지 못했을 수 있어, 색인을 연 결과를 따른다. */
const readFolders = async ({
  config,
  index,
  dataRepoRoots,
}: Context): Promise<StatusResponse["folders"]> => {
  const { problem } = index.state();
  const folders = await checkFolders({ config, repoRoots: dataRepoRoots });

  return folders.map((folder) =>
    folder.key === "data" && problem !== null
      ? { ...folder, state: problem }
      : folder,
  );
};

const answerStatus = async (context: Context) =>
  json({
    folders: await readFolders(context),
    reading: context.isReading(),
    readAt: context.now().toISOString(),
    projectListFile: projectListFileOf(context.config.dataDir),
    records: {
      known: KNOWN_RECORDS_VERSION,
      found: await readRecordsVersion(context.config.harnessDir),
    },
    index: { ...context.index.state(), projects: context.sync.reading() },
  });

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

/** 추가한 프로젝트의 행동이 아니면 `null`이다. */
const fileOfCall = (
  { sessionFiles }: Logs,
  index: SessionIndex,
  call: string,
) => {
  const file = index.fileOf(call);

  return file !== null && sessionFiles.has(sessionOfFile(file)) ? file : null;
};

const answerSceneSource = async (
  { now, index, readRecords }: Context,
  call: string,
) => {
  const logs = await readRecords();
  if (typeof logs === "string") return refuse(logs);
  const file = fileOfCall(logs, index, call);
  if (file !== null) await index.refresh([file]);

  return answerText(
    await readSceneSource(logs, call, now, readBlockedResults(logs, index)),
  );
};

const answerActionSource = async (
  { index, readRecords }: Context,
  call: string,
) => {
  const logs = await readRecords();
  if (typeof logs === "string") return refuse(logs);
  const file = fileOfCall(logs, index, call);

  return answerText(
    file === null ? "not-found" : await readActionSource(file, call),
  );
};

/** 기록을 세는 답은 모두 같은 기록에서 읽고 같은 잰 때를 붙인다. */
const answerMeasured = async (
  { now, readRecords }: Context,
  read: (
    logs: Logs,
  ) => Unmeasured | Promise<Unmeasured | keyof typeof ERROR_STATUS>,
) => {
  const logs = await readRecords();
  if (typeof logs === "string") return refuse(logs);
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

const answerReasons = async ({ query, readRecords }: Asked, id: string) => {
  const scope = scopeOf(query);
  if (scope === null) return refuse("bad-request");

  const logs = await readRecords();

  return answerText(
    typeof logs === "string"
      ? logs
      : await readRuleReasons(logs, id, rangeOfPeriod(scope.period)),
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
  answerMeasured(context, async (logs) => ({
    projects: await context.days.readProjects(logs),
  }));

const answerFound = (context: Context) =>
  answerMeasured(context, (logs) => readPicks(logs, context.home));

const answerChangeAdded = async (asked: Asked) => {
  const change = await readChange(asked.request);
  if (change === null) return refuse("bad-request");
  const changed = await changeAdded(change, asked);

  return typeof changed === "string" ? refuse(changed) : json(changed);
};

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
      stop = watch.listen((event) => {
        controller.enqueue(encoder.encode(eventText(event)));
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

/** 묻지 않은 기간은 7일이고, 묻지 않은 마지막 날은 오늘이다. */
const answerDashboard = async (asked: Asked) => {
  const { query, now, dashboard } = asked;
  const period = periodOf(
    query.get("days") ?? "7",
    query.get("lastDay") ?? dayKey(now()),
  );

  return period === null
    ? refuse("bad-request")
    : answerMeasured(asked, (logs) => dashboard.readDashboard(logs, period));
};

const ROUTES: Route[] = [
  {
    method: "GET",
    shape: "/api/status",
    path: /^\/api\/status$/,
    answer: answerStatus,
  },
  {
    method: "GET",
    shape: "/api/dashboard",
    path: /^\/api\/dashboard$/,
    answer: answerDashboard,
  },
  {
    method: "GET",
    shape: "/api/rules",
    path: /^\/api\/rules$/,
    answer: answerRules,
  },
  {
    method: "GET",
    shape: "/api/rules/rule/:id",
    path: /^\/api\/rules\/rule\/([^/]+)$/,
    answer: answerRule,
  },
  {
    method: "GET",
    shape: "/api/rules/rule/:id/reasons",
    path: /^\/api\/rules\/rule\/([^/]+)\/reasons$/,
    answer: answerReasons,
  },
  {
    method: "GET",
    shape: "/api/rules/hook/:name",
    path: /^\/api\/rules\/hook\/([^/]+)$/,
    answer: answerHook,
  },
  {
    method: "GET",
    shape: "/api/rules/hook-unknown",
    path: /^\/api\/rules\/hook-unknown$/,
    answer: answerUnknownHook,
  },
  {
    method: "GET",
    shape: "/api/rules/hook-outside",
    path: /^\/api\/rules\/hook-outside$/,
    answer: answerOutsideHook,
  },
  {
    method: "GET",
    shape: "/api/scenes/:call/source",
    path: /^\/api\/scenes\/([^/]+)\/source$/,
    answer: answerSceneSource,
  },
  {
    method: "GET",
    shape: "/api/actions/:call/source",
    path: /^\/api\/actions\/([^/]+)\/source$/,
    answer: answerActionSource,
  },
  {
    method: "GET",
    shape: "/api/projects",
    path: /^\/api\/projects$/,
    answer: answerProjects,
  },
  {
    method: "GET",
    shape: "/api/projects/found",
    path: /^\/api\/projects\/found$/,
    answer: answerFound,
  },
  {
    method: "POST",
    shape: "/api/projects/added",
    path: /^\/api\/projects\/added$/,
    answer: answerChangeAdded,
  },
  {
    method: "GET",
    shape: "/api/session-places",
    path: /^\/api\/session-places$/,
    answer: answerPlaces,
  },
  {
    method: "GET",
    shape: "/api/projects/:project/days/:day",
    path: /^\/api\/projects\/([^/]+)\/days\/([^/]+)$/,
    answer: answerDay,
  },
  {
    method: "GET",
    shape: "/api/projects/:project/activity/:day",
    path: /^\/api\/projects\/([^/]+)\/activity\/([^/]+)$/,
    answer: answerActivity,
  },
  {
    method: "GET",
    shape: "/api/projects/:project/periods/:days/:lastDay",
    path: /^\/api\/projects\/([^/]+)\/periods\/([^/]+)\/([^/]+)$/,
    answer: answerPeriod,
  },
  {
    method: "GET",
    shape: "/api/projects/:project/works/:work/stages",
    path: /^\/api\/projects\/([^/]+)\/works\/([^/]+)\/stages$/,
    answer: answerWorkStages,
  },
  {
    method: "GET",
    shape: "/api/events",
    path: /^\/api\/events$/,
    answer: answerEvents,
  },
];

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
};

const answerApi = async (
  request: Request,
  { pathname, searchParams }: URL,
  matched: Route[],
  prepare: () => Promise<Context>,
): Promise<Response> => {
  const { method } = request;
  const route = matched.find((candidate) => candidate.method === method);
  if (route === undefined) {
    return refuse(
      method === "GET" && matched.length === 0 ? "not-found" : "bad-request",
    );
  }

  const encoded = route.path.exec(pathname)?.slice(1) ?? [];
  const params = encoded.flatMap((text) => decode(text) ?? []);

  return params.length < encoded.length
    ? refuse("bad-request")
    : route.answer(
        { ...(await prepare()), query: searchParams, request },
        ...params,
      );
};

const handle = async (
  request: Request,
  prepare: () => Promise<Context>,
): Promise<Response | null> => {
  const address = new URL(request.url);
  const { pathname } = address;
  if (!pathname.startsWith("/api/")) return null;

  const startedAt = performance.now();
  const matched = ROUTES.filter(({ path }) => path.test(pathname));

  try {
    return await answerApi(request, address, matched, prepare);
  } finally {
    const took = Math.round(performance.now() - startedAt);
    console.log(`${matched[0]?.shape ?? "/api/*"} ${took}ms`);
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

export const createPlayback = (
  deps: Deps,
): {
  handle: (request: Request) => Promise<Response | null>;
  /** 던지지 않는다. */
  readAhead: () => Promise<void>;
} => {
  let isStarting = false;
  const prepare = shareOnce(async (): Promise<Context> => {
    const opened = await openIndex(deps);
    const sync = createIndexSync({
      index: opened.index,
      onSettled: async () =>
        watch.announce({
          projects: await projects.findAll(),
          listChanged: false,
        }),
    });
    const projectList = createProjectList(deps.config.dataDir);
    const readAdded = createRecordReader({
      ...deps,
      index: opened.index,
      projectList,
    });
    const readRecords = async () => {
      const logs = await readAdded();
      if (typeof logs !== "string") sync.follow(logs.found.projects);

      return logs;
    };
    const days = createDayReader({ ...deps, index: opened.index });
    const projects = createProjectFinder(async () => {
      const logs = await readRecords();

      return typeof logs === "string" ? null : days.readSessionProjects(logs);
    });
    const listFile = projectListFileOf(deps.config.dataDir);
    const watch = createRecordWatch({
      look: () => lookAtRecords(deps),
      eventOf: async (changes) => {
        const listChanged = changes.some(({ path }) => path === listFile);

        return {
          projects: listChanged
            ? await projects.findAll()
            : await projects.findProjectsOf(await findTouched(deps, changes)),
          listChanged,
        };
      },
      wait: deps.wait ?? (() => Bun.sleep(LOOK_EVERY_MS)),
    });

    return {
      ...deps,
      ...opened,
      readRecords,
      projectList,
      days,
      dashboard: createDashboardReader({ ...deps, index: opened.index }),
      rules: createRuleReader({ ...deps, index: opened.index, days }),
      watch,
      sync,
      isReading: () => isStarting || opened.index.state().state === "building",
    };
  });

  return {
    handle: (request) => handle(request, prepare),
    readAhead: () =>
      withoutThrowing(async () => {
        isStarting = true;
        try {
          const { readRecords } = await prepare();
          await readRecords();
        } finally {
          isStarting = false;
        }
        const { sync } = await prepare();
        await sync.settled();
      }),
  };
};
