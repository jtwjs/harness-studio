import { sceneKey } from "@/entities/rule";
import type { Scene } from "@/shared/api";

export type ScenePick = "again" | "all";

export const GROUPS_PER_PAGE = 20;

export const pickScenes = (scenes: Scene[], pick: ScenePick): Scene[] =>
  pick === "all"
    ? scenes
    : scenes.filter(({ next }) => next === "blocked-again");

type SceneGroup = { key: string; latest: Scene; earlier: Scene[] };

/** 작업을 모르는 장면은 저마다 한 묶음이다. */
const groupKey = (scene: Scene) =>
  scene.work === null
    ? `scene ${sceneKey(scene)}`
    : `work ${scene.project} ${scene.work.key}`;

/** 받는 장면은 새것부터다. 묶음도 그 안의 장면도 새것부터다. */
export const sceneGroups = (scenes: Scene[]): SceneGroup[] =>
  [...Map.groupBy(scenes, groupKey)].flatMap(([key, [latest, ...earlier]]) =>
    latest ? [{ key, latest, earlier }] : [],
  );

export const hasEarlier = (
  { earlier }: SceneGroup,
  opened: string | undefined,
): boolean => earlier.some((scene) => sceneKey(scene) === opened);

/** 상세를 열 때의 모습이다. 주소가 가리키는 장면이 가려지지 않는다. */
export const firstScenesView = (
  scenes: Scene[],
  opened: string | undefined,
): { pick: ScenePick; unfolded: string[]; limit: number } => {
  const again = pickScenes(scenes, "again");
  const isOpened = (scene: Scene) => sceneKey(scene) === opened;
  const isOutsideAgain = scenes.some(isOpened) && !again.some(isOpened);
  const pick = again.length === 0 || isOutsideAgain ? "all" : "again";
  const groups = sceneGroups(pickScenes(scenes, pick));
  const openedAt = groups.findIndex(
    (group) => isOpened(group.latest) || hasEarlier(group, opened),
  );

  return {
    pick,
    unfolded: groups
      .filter((group) => hasEarlier(group, opened))
      .map(({ key }) => key),
    limit:
      Math.max(1, Math.ceil((openedAt + 1) / GROUPS_PER_PAGE)) *
      GROUPS_PER_PAGE,
  };
};
