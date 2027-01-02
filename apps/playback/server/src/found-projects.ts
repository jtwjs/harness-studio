import type { Config } from "./config.ts";
import type { ProjectRow } from "./contract.ts";
import { nameProjects, type ProjectName } from "./model/projects.ts";
import { findSessionPlaces, type SessionPlaces } from "./session-places.ts";
import type { HookLine } from "./sources/hook-log.ts";
import type { AddedProjects } from "./sources/project-list.ts";
import type { SessionIndex } from "./sources/session-index.ts";

export type FoundProject = {
  /** 본 클론의 경로다. */
  clone: string;
  row: ProjectName & Pick<ProjectRow, "colorIndex">;
  isAdded: boolean;
  /** 세션 번호에서 본 세션 파일로 간다. 기록이 없으면 비어 있다. */
  sessionFiles: Map<string, string>;
};
export type FoundProjects = {
  /** 기록이 있는 것이 앞이고 저마다 이름의 차례다. */
  projects: FoundProject[];
  /** 추가한 본 클론이고 추가한 차례다. 모두 `projects`에도 있다. */
  addedClones: string[];
  places: SessionPlaces;
  /** 시험 세션은 세지 않는다. */
  unknownSessions: number;
};

const foundIn = (
  places: SessionPlaces,
  files: Map<string, string>,
  added: AddedProjects,
): FoundProjects => {
  const placed = [...places].flatMap(([session, place]) =>
    place === null ? [] : [{ session, clone: place.project }],
  );
  const sessionsByClone = Map.groupBy(placed, ({ clone }) => clone);
  const addedClones = [...new Set(added.clones)];
  const sessionFilesOf = (clone: string) =>
    new Map(
      (sessionsByClone.get(clone) ?? []).flatMap(({ session }) => {
        const file = files.get(session);

        return file === undefined ? [] : [[session, file] as const];
      }),
    );

  return {
    projects: [...nameProjects([...sessionsByClone.keys()], added.clones)].map(
      ([clone, name]) => {
        const isAdded = addedClones.includes(clone);

        return {
          clone,
          row: {
            ...name,
            colorIndex: isAdded ? (added.colors.get(clone) ?? null) : null,
          },
          isAdded,
          sessionFiles: sessionFilesOf(clone),
        };
      },
    ),
    addedClones,
    places,
    unknownSessions: places.size - placed.length,
  };
};

/** 추가한 것만 남기지 않고 찾은 것을 모두 낸다. 세션 기록의 폴더를 못 읽으면 `null`이다. */
export const findProjects = async (
  records: { hookLines: HookLine[]; sessionFiles: Map<string, string> },
  added: AddedProjects,
  settings: { config: Config; home: string; index: SessionIndex },
): Promise<FoundProjects | null> => {
  const places = await findSessionPlaces(records, settings);

  return places === null ? null : foundIn(places, records.sessionFiles, added);
};

/** 기록을 다시 읽지 않고 추가한 목록만 바꾼다. */
export const withAdded = (
  { projects, places }: FoundProjects,
  added: AddedProjects,
): FoundProjects =>
  foundIn(
    places,
    new Map(projects.flatMap(({ sessionFiles }) => [...sessionFiles])),
    added,
  );
