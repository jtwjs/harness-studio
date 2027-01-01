import { useState } from "react";

import { AGAIN_WORD, sceneKey } from "@/entities/rule";
import type { Scene } from "@/shared/api";
import { cn } from "@/shared/lib/cn";
import { formatCount } from "@/shared/lib/format-count";
import { useLetterKeys } from "@/shared/model/letter-keys";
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

/** 앞의 장면이 접힌 뒤에 부른다. 초점이 가면 그 줄이 보이는 자리로 구른다. */
const focusScene = (scene: HTMLElement | null) =>
  scene?.querySelector<HTMLElement>("[aria-expanded]")?.focus();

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
  /** 누르지 않고 연 장면을 화면에 보이게 하는 법이다. */
  const [arrival, setArrival] = useState({
    scene: openedScene,
    show: scrollToScene,
  });
  const [{ pick, unfolded, limit }, setView] = useState(() =>
    firstScenesView(scenes, openedScene),
  );
  const groups = sceneGroups(pickScenes(scenes, pick));
  const restCount = groups.length - limit;
  const shownGroups = groups.slice(0, limit).map((group) => {
    const isUnfolded =
      unfolded.includes(group.key) || hasEarlier(group, openedScene);

    return {
      key: group.key,
      shown: isUnfolded ? [group.latest, ...group.earlier] : [group.latest],
      foldedCount: isUnfolded ? 0 : group.earlier.length,
    };
  });

  const moveScene = (step: -1 | 1) => {
    const keys = shownGroups.flatMap(({ shown }) => shown.map(sceneKey));
    const next = keys[keys.findIndex((key) => key === openedScene) + step];
    if (next === undefined) return;

    setArrival({ scene: next, show: focusScene });
    onSceneToggle(next);
  };
  useLetterKeys({
    BracketLeft: () => moveScene(-1),
    BracketRight: () => moveScene(1),
  });

  const pickView = (picked: ScenePick) => {
    setArrival({ scene: undefined, show: scrollToScene });
    setView({ pick: picked, unfolded: [], limit: GROUPS_PER_PAGE });
  };
  const toggleByHand = (scene: string) => {
    setArrival({ scene: undefined, show: scrollToScene });
    onSceneToggle(scene);
  };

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
              onPick={() => pickView(option.pick)}
            />
          ))}
        </div>
        <span className="ml-auto text-ink-mute">작업마다 마지막 막힘</span>
      </div>
      {shownGroups.map(({ key, shown, foldedCount }) => (
        <div key={key} className="border-t border-line">
          {shown.map((scene) => {
            const own = sceneKey(scene);
            const isOpen = own === openedScene;

            return (
              <SceneLine
                key={own}
                ref={isOpen && own === arrival.scene ? arrival.show : undefined}
                scene={scene}
                detail={detail}
                isOpen={isOpen}
                onToggle={() => toggleByHand(own)}
              />
            );
          })}
          {foldedCount > 0 && (
            <MoreButton
              name={`${formatCount(foldedCount)}번 더 보기`}
              onMore={() =>
                setView({ pick, limit, unfolded: [...unfolded, key] })
              }
            />
          )}
        </div>
      ))}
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
