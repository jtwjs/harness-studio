import { http, HttpResponse } from "msw/http";
import type {
  RuleDetailResponse,
  RulesResponse,
  SceneSourceResponse,
  StatusResponse,
} from "@/shared/api";

export const ruleHandlers = {
  list: (response: RulesResponse) =>
    http.get("/api/rules", () => HttpResponse.json(response)),
  hookDetail: (id: string, response: RuleDetailResponse) =>
    http.get(`/api/rules/hook/${id}`, () => HttpResponse.json(response)),
  source: (call: string, response: SceneSourceResponse) =>
    http.get(`/api/scenes/${call}/source`, () => HttpResponse.json(response)),
  status: (response: StatusResponse) =>
    http.get("/api/status", () => HttpResponse.json(response)),
};
