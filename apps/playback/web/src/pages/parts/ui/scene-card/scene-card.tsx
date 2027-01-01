import { useState } from "react";

import { SceneItem } from "@/entities/rule";
import { FoldedBlock } from "@/shared/ui/folded-block";
import { TextBlock } from "@/shared/ui/text-block";

import type {
  SceneFold,
  SceneSample,
  SceneText,
} from "../../config/scene-samples";

const TEXT_LABELS = {
  expandLabel: (restCount: number) => `나머지 ${restCount}줄 보기`,
  collapseLabel: "접기",
};
const WORK_NAME = "목록 나누기";

export const SceneCard = ({
  scene,
  toolWord,
  isOpenAtFirst,
  parts,
}: SceneSample) => {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <SceneItem
        scene={scene}
        time="12-29 13:12"
        workName={WORK_NAME}
        track="sample-list"
        toolWord={toolWord}
        workSlot={WORK_NAME}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
      >
        {parts.map((part) => (
          <ScenePart key={part.label} part={part} />
        ))}
      </SceneItem>
    </div>
  );
};

const ScenePart = ({ part }: { part: SceneText | SceneFold }) => {
  if (part.type === "text") {
    return (
      <TextBlock
        label={part.label}
        text={part.text}
        isProse={part.isProse}
        cutNote={part.cutNote}
        {...TEXT_LABELS}
      />
    );
  }

  return (
    <FoldedBlock
      label={part.label}
      summary={part.summary}
      expandLabel={`${part.contentName} 보기 · ${part.size}`}
      collapseLabel={`${part.contentName} 접기`}
    >
      {part.texts.map(({ label, text }) => (
        <TextBlock key={text} label={label} text={text} {...TEXT_LABELS} />
      ))}
    </FoldedBlock>
  );
};
