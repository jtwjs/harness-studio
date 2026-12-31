import { http, HttpResponse } from "msw/http";
import type {
  RuleDetailResponse,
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
  hookDetail: (id: string, response: RuleDetailResponse) =>
    http.get(`/api/rules/hook/${id}`, () => HttpResponse.json(response)),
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
