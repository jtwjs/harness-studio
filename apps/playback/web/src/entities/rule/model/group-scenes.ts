import type { Scene } from "@/shared/api";

type SceneGroup = { session: string | null; scenes: Scene[] };

/** 받는 장면은 새것부터다. */
export const groupScenes = (scenes: Scene[]): SceneGroup[] => {
  const groups = [...Map.groupBy(scenes, ({ session }) => session)].map(
    ([session, same]) => ({ session, scenes: same.toReversed() }),
  );

  return [
    ...groups.filter(({ session }) => session !== null),
    ...groups.filter(({ session }) => session === null),
  ];
};
