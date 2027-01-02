import { act, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import { sampleFound } from "@/entities/day/api/day.msw.ts";
import { pickServer } from "@/features/project-pick/api/project-pick.msw.ts";
import type { FoundProjectsResponse, ProjectPick } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";
import { FakeEventSource } from "@/shared/test/event-source.ts";

export const OPEN = "프로젝트 추가";

export const LIST_FILE = "/sample/data/projects.json";

export const pickOf = (
  key: string,
  over: Partial<ProjectPick> = {},
): ProjectPick => ({
  key,
  name: key,
  short: key.slice(-2).toUpperCase(),
  folder: `~/work/${key}`,
  lastDay: "2026-11-20",
  sessions: 3,
  isAdded: false,
  ...over,
});

export const serve = (over: Partial<FoundProjectsResponse> = {}) => {
  const { state, handlers } = pickServer({ ...sampleFound, ...over });
  server.use(...handlers);

  return state;
};

export const findPicker = async () => {
  const dialog = await screen.findByRole("dialog", { name: OPEN });
  await within(dialog).findAllByRole("radio");

  return within(dialog);
};

/** 창이 열려 뒤가 가려졌어도 찾는다. */
export const menuNames = () =>
  within(screen.getByRole("navigation", { name: "프로젝트", hidden: true }))
    .getAllByRole("link", { hidden: true })
    .map((link) => link.getAttribute("href") ?? "")
    .flatMap((href) => /^\/p\/([^/]+)/.exec(href)?.[1] ?? []);

/** 다른 탭에서 추가한 목록을 바꿨다고 서버가 알린다. */
export const notifyListChanged = async () => {
  await waitFor(() => {
    expect(FakeEventSource.live).toHaveLength(1);
  });
  act(() =>
    FakeEventSource.live[0]?.send(
      JSON.stringify({ projects: [], listChanged: true }),
    ),
  );
};

/** 그 뒤에 부른 두 목록의 답을 붙잡고, 놓아주는 함수를 낸다. */
export const holdLists = (state: ReturnType<typeof serve>) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  state.listsHeld = promise;

  return async () => {
    resolve();
    await act(() => new Promise((done) => setTimeout(done, 50)));
  };
};
