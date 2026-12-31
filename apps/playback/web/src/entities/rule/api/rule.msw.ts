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
  /** 한 번만 실패한다. */
  failedSource: (call: string) =>
    http.get(`/api/scenes/${call}/source`, unreadable, { once: true }),
  list: (response: RulesResponse) =>
    http.get("/api/rules", () => HttpResponse.json(response)),
  hookDetail: (id: string, response: RuleDetailResponse) =>
    http.get(`/api/rules/hook/${id}`, () => HttpResponse.json(response)),
  source: (call: string, response: SceneSourceResponse) =>
    http.get(`/api/scenes/${call}/source`, () => HttpResponse.json(response)),
  status: (response: StatusResponse) =>
    http.get("/api/status", () => HttpResponse.json(response)),
  /** 부를 때마다 `next`가 주는 답을 보낸다. */
  changingStatus: (next: () => StatusResponse) =>
    http.get("/api/status", () => HttpResponse.json(next())),
};
