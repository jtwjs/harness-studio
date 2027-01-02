import { http, HttpResponse } from "msw";
import type {
  ChangeAddedRequest,
  FoundProjectsResponse,
  ProjectPick,
} from "@/shared/api";

/** 추가하고 빼면 그 뒤의 두 목록이 바뀐다. */
export const pickServer = (found: FoundProjectsResponse) => {
  const state = {
    projects: found.projects,
    sent: [] as ChangeAddedRequest[],
    /** 다음 저장을 이 답으로 거절한다. */
    refusal: null as "projects-unsaved" | "unreadable" | null,
    /** 목록 파일을 못 읽어 두 목록과 저장이 모두 실패한다. */
    isBroken: false,
    /** 다음 저장의 답을 이것이 풀릴 때까지 붙잡는다. */
    held: Promise.resolve(),
    /** 두 목록의 답은 부른 때의 것이고, 이것이 풀릴 때까지 붙잡는다. */
    listsHeld: Promise.resolve(),
  };
  const change = ({ add, remove }: ChangeAddedRequest) =>
    state.projects.map((project): ProjectPick => ({
      ...project,
      isAdded:
        add.includes(project.key) ||
        (project.isAdded && !remove.includes(project.key)),
    }));
  const answer = (body: () => object) =>
    state.isBroken
      ? HttpResponse.json({ error: "projects-unreadable" }, { status: 500 })
      : HttpResponse.json(body());
  const answerList = async (body: () => object) => {
    const reply = answer(body);
    await state.listsHeld;

    return reply;
  };
  const added = () => state.projects.filter(({ isAdded }) => isAdded);

  return {
    state,
    handlers: [
      http.get("/api/projects", () =>
        answerList(() => ({
          projects: added().map(
            ({ key, name, short, lastDay }, colorIndex) => ({
              key,
              name,
              short,
              colorIndex,
              lastDay,
            }),
          ),
          measured: found.measured,
        })),
      ),
      http.get("/api/projects/found", () =>
        answerList(() => ({ ...found, projects: state.projects })),
      ),
      http.post<never, ChangeAddedRequest>(
        "/api/projects/added",
        async ({ request }) => {
          const asked = await request.json();
          state.sent.push(asked);
          const { refusal, held } = state;
          await held;
          if (refusal !== null) {
            return HttpResponse.json({ error: refusal }, { status: 500 });
          }
          state.projects = change(asked);

          return answer(() => ({ added: added().map(({ key }) => key) }));
        },
      ),
    ],
  };
};
