import { http, HttpResponse } from "msw/http";
import type {
  RuleDetailResponse,
  RuleReasonsResponse,
  RulesResponse,
  SceneSourceResponse,
  StatusResponse,
} from "@/shared/api";

const unreadable = () =>
  HttpResponse.json({ error: "unreadable" }, { status: 500 });

export const ruleHandlers = {
  failedStatus: () => http.get("/api/status", unreadable),
  /** `released`가 끝난 뒤에 실패한다. */
  heldFailedStatus: (released: Promise<void>) =>
    http.get("/api/status", async () => {
      await released;

      return unreadable();
    }),
  /** 한 번만 실패한다. */
  failedSource: (call: string) =>
    http.get(`/api/scenes/${call}/source`, unreadable, { once: true }),
  /** 세션 기록에서 그 호출을 찾지 못했다. */
  missingSource: (call: string) =>
    http.get(`/api/scenes/${call}/source`, () =>
      HttpResponse.json({ error: "not-found" }, { status: 404 }),
    ),
  /** 한 번만 닿지 못한다. */
  unreachableSource: (call: string) =>
    http.get(`/api/scenes/${call}/source`, () => HttpResponse.error(), {
      once: true,
    }),
  /** 한 번만 화면이 모르는 꼴로 답한다. */
  oddSource: (call: string) =>
    http.get(`/api/scenes/${call}/source`, () => HttpResponse.json({ call }), {
      once: true,
    }),
  /** `released`가 끝날 때까지 답하지 않는다. */
  heldSource: (
    released: Promise<void>,
    response: SceneSourceResponse,
    onAsk = () => {},
  ) =>
    http.get(`/api/scenes/${response.call}/source`, async () => {
      onAsk();
      await released;

      return HttpResponse.json(response);
    }),
  /** 끝까지 답하지 않는다. */
  silentSource: (call: string) =>
    http.get(
      `/api/scenes/${call}/source`,
      () => new Promise<never>(() => undefined),
    ),
  list: (response: RulesResponse) =>
    http.get("/api/rules", () => HttpResponse.json(response)),
  /** 부를 때마다 주소의 쿼리에 맞는 답을 만든다. */
  answeringList: (answer: (query: URLSearchParams) => RulesResponse) =>
    http.get("/api/rules", ({ request }) =>
      HttpResponse.json(answer(new URL(request.url).searchParams)),
    ),
  /** `released`가 끝날 때까지 답하지 않는다. */
  heldList: (released: Promise<void>, response: RulesResponse) =>
    http.get("/api/rules", async () => {
      await released;

      return HttpResponse.json(response);
    }),
  /** 한 번만 실패한다. */
  failedList: () => http.get("/api/rules", unreadable, { once: true }),
  /** 화면이 모르는 꼴로 답한다. */
  oddList: (response: Record<string, unknown>) =>
    http.get("/api/rules", () => HttpResponse.json(response)),
  /** `path`는 `/api/rules/` 뒤의 자리다. */
  detail: (path: string, response: RuleDetailResponse) =>
    http.get(`/api/rules/${path}`, () => HttpResponse.json(response)),
  /** 부를 때마다 주소의 쿼리에 맞는 답을 만든다. */
  answeringDetail: (
    path: string,
    answer: (query: URLSearchParams) => RuleDetailResponse,
  ) =>
    http.get(`/api/rules/${path}`, ({ request }) =>
      HttpResponse.json(answer(new URL(request.url).searchParams)),
    ),
  /** `released`가 끝날 때까지 답하지 않는다. */
  heldDetail: (
    released: Promise<void>,
    path: string,
    response: RuleDetailResponse,
  ) =>
    http.get(`/api/rules/${path}`, async () => {
      await released;

      return HttpResponse.json(response);
    }),
  /** 한 번만 실패한다. */
  failedDetail: (path: string) =>
    http.get(`/api/rules/${path}`, unreadable, { once: true }),
  reasons: (
    rule: string,
    response: RuleReasonsResponse,
    onAsk: (query: URLSearchParams) => void = () => {},
  ) =>
    http.get(`/api/rules/rule/${rule}/reasons`, ({ request }) => {
      onAsk(new URL(request.url).searchParams);

      return HttpResponse.json(response);
    }),
  /** `released`가 끝날 때까지 답하지 않는다. */
  heldReasons: (
    released: Promise<void>,
    rule: string,
    response: RuleReasonsResponse,
  ) =>
    http.get(`/api/rules/rule/${rule}/reasons`, async () => {
      await released;

      return HttpResponse.json(response);
    }),
  /** 한 번만 실패한다. */
  failedReasons: (rule: string) =>
    http.get(`/api/rules/rule/${rule}/reasons`, unreadable, { once: true }),
  source: (
    call: string,
    response: SceneSourceResponse,
    onAsk: (call: string) => void = () => {},
  ) =>
    http.get(`/api/scenes/${call}/source`, () => {
      onAsk(call);

      return HttpResponse.json(response);
    }),
  status: (response: StatusResponse) =>
    http.get("/api/status", () => HttpResponse.json(response)),
  /** 부를 때마다 `next`가 주는 답을 보낸다. */
  changingStatus: (next: () => StatusResponse) =>
    http.get("/api/status", () => HttpResponse.json(next())),
};
