import { http, HttpResponse } from "msw";
import type { ChangeAddedRequest } from "@/shared/api";

const PATH = "/api/projects/added";

export const projectPickHandlers = {
  /** `change`가 낸 추가한 프로젝트의 열쇠로 답한다. */
  saved: (change: (asked: ChangeAddedRequest) => Promise<string[]>) =>
    http.post<never, ChangeAddedRequest>(PATH, async ({ request }) =>
      HttpResponse.json({ added: await change(await request.json()) }),
    ),
  /** `released`가 끝난 뒤 파일에 쓰지 못했다고 답한다. 한 번만 실패한다. */
  unsaved: (released = Promise.resolve()) =>
    http.post(
      PATH,
      async () => {
        await released;

        return HttpResponse.json(
          { error: "projects-unsaved" },
          { status: 500 },
        );
      },
      { once: true },
    ),
};
