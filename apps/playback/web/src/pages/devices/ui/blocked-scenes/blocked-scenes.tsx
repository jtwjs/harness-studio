import { useState } from "react";

import { AGAIN_WORD, sceneKey } from "@/entities/rule";
import type { Scene } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { LinkButton } from "@/shared/ui/link-button";

import {
  firstScenesView,
  GROUPS_PER_PAGE,
  hasEarlier,
  pickScenes,
  sceneGroups,
  type ScenePick,
} from "../../model/scene-groups";
import type { ReceivedDetail } from "../../model/use-scene-result";
import { SceneLine } from "../scene-line";

const PICKS: { pick: ScenePick; word: string }[] = [
  { pick: "again", word: AGAIN_WORD },
  { pick: "all", word: "모두" },
];

const scrollToScene = (scene: HTMLElement | null) => {
  if (scene?.offsetParent) scene.offsetParent.scrollTop = scene.offsetTop;
};

interface BlockedScenesProps {
  /** 새것부터다. */
  scenes: Scene[];
  detail: ReceivedDetail;
  /** 펼친 장면이다. 값은 `sceneKey`가 만든다. */
  openedScene: string | undefined;
  onSceneToggle: (scene: string) => void;
}

export const BlockedScenes = ({
  scenes,
  detail,
  openedScene,
  onSceneToggle,
}: BlockedScenesProps) => {
  const [openedFirst] = useState(openedScene);
  const [{ pick, unfolded, limit }, setView] = useState(() =>
    firstScenesView(scenes, openedScene),
  );
  const groups = sceneGroups(pickScenes(scenes, pick));
  const restCount = groups.length - limit;

  return (
    <section className="border-t border-line text-label">
      <div className="flex min-h-9 flex-wrap items-center gap-x-4 px-4">
        <h3 className="text-heading text-ink">막힌 장면</h3>
        <div className="flex gap-3">
          {PICKS.map((option) => (
            <PickButton
              key={option.pick}
              name={`${option.word} ${formatCount(pickScenes(scenes, option.pick).length)}`}
              isPicked={option.pick === pick}
              onPick={() =>
                setView({
                  pick: option.pick,
                  unfolded: [],
                  limit: GROUPS_PER_PAGE,
                })
              }
            />
          ))}
        </div>
        <span className="ml-auto text-ink-mute">작업마다 마지막 막힘</span>
      </div>
      {groups.slice(0, limit).map((group) => {
        const { key, latest, earlier } = group;
        const isUnfolded =
          unfolded.includes(key) || hasEarlier(group, openedScene);
        const shown = isUnfolded ? [latest, ...earlier] : [latest];

        return (
          <div key={key} className="border-t border-line">
            {shown.map((scene) => {
              const own = sceneKey(scene);

              return (
                <SceneLine
                  key={own}
                  ref={own === openedFirst ? scrollToScene : undefined}
                  scene={scene}
                  detail={detail}
                  isOpen={own === openedScene}
                  onToggle={() => onSceneToggle(own)}
                />
              );
            })}
            {!isUnfolded && earlier.length > 0 && (
              <MoreButton
                name={`${formatCount(earlier.length)}번 더 보기`}
                onMore={() =>
                  setView({ pick, limit, unfolded: [...unfolded, key] })
                }
              />
            )}
          </div>
        );
      })}
      {restCount > 0 && (
        <MoreButton
          name={`작업 ${formatCount(restCount)}개 더 보기`}
          onMore={() =>
            setView({ pick, unfolded, limit: limit + GROUPS_PER_PAGE })
          }
        />
      )}
    </section>
  );
};

interface PickButtonProps {
  name: string;
  isPicked: boolean;
  onPick: () => void;
}

const PickButton = ({ name, isPicked, onPick }: PickButtonProps) => (
  <button
    type="button"
    aria-pressed={isPicked}
    onClick={onPick}
    className={cn(
      "flex h-8 cursor-pointer items-center border-b-2 px-1 pt-0.5 whitespace-nowrap",
      isPicked
        ? "border-ink font-semibold text-ink"
        : "border-transparent text-ink-mute hover:text-ink hover:underline",
    )}
  >
    {name}
  </button>
);

const MoreButton = ({ name, onMore }: { name: string; onMore: () => void }) => (
  <div className="flex h-9 items-center border-t border-line px-3">
    <LinkButton onClick={onMore}>{name}</LinkButton>
  </div>
);
