import { screen, within } from "@testing-library/react";
import { sampleFound } from "@/entities/day/api/day.msw.ts";
import { pickServer } from "@/features/project-pick/api/project-pick.msw.ts";
import type { FoundProjectsResponse, ProjectPick } from "@/shared/api";
import { server } from "@/shared/msw/server.ts";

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
