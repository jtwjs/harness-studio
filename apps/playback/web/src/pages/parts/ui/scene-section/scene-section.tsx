import { SCENE_SAMPLES } from "../../config/scene-samples";
import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";
import { SceneCard } from "../scene-card";

export const SceneSection = () => (
  <PartSection title="장면" note="줄을 누르면 펴지고 접힌다">
    <div className="flex flex-wrap items-start gap-6">
      {SCENE_SAMPLES.map((scene) => (
        <PartSample
          key={scene.name}
          name={scene.name}
          className="w-102 max-w-full"
        >
          <SceneCard {...scene} />
        </PartSample>
      ))}
    </div>
  </PartSection>
);
