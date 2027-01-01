import { Link } from "@tanstack/react-router";
import type { Ref } from "react";

import { dayAt, formatMoment, toolWordOf } from "@/entities/day";
import { SceneItem } from "@/entities/rule";
import type { Scene } from "@/shared/api";

import { sceneWorkName } from "../../model/scene-words";
import {
  type ReceivedDetail,
  useSceneResult,
} from "../../model/use-scene-result";
import { SceneBody } from "../scene-body";

/** 타임라인의 주소에서 모든 작업을 가리키는 값이다. */
const ALL_WORKS = "all";

interface SceneLineProps {
  scene: Scene;
  detail: ReceivedDetail;
  isOpen: boolean;
  ref?: Ref<HTMLElement>;
  onToggle: () => void;
}

export const SceneLine = ({
  scene,
  detail,
  isOpen,
  ref,
  onToggle,
}: SceneLineProps) => {
  const { next, nextPattern } = useSceneResult({ scene, detail });
  const { call, project, work, tool } = scene;
  const atMs = Date.parse(scene.at);
  const workName = sceneWorkName(scene);

  return (
    <SceneItem
      ref={ref}
      scene={{ ...scene, next, nextPattern }}
      time={formatMoment(atMs)}
      workName={workName}
      track={work?.track ?? null}
      toolWord={tool === null ? "도구 모름" : toolWordOf(tool)}
      workSlot={
        call === null || project === null ? (
          workName
        ) : (
          <Link
            to="/p/$project/timeline"
            params={{ project }}
            search={{
              day: dayAt(atMs),
              work: work?.key ?? ALL_WORKS,
              action: call,
            }}
            className="relative z-1 underline decoration-1 underline-offset-3 hover:decoration-2"
          >
            {workName}
          </Link>
        )
      }
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <SceneBody call={call} />
    </SceneItem>
  );
};
