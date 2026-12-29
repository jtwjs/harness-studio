import { type ReactNode, useState } from "react";

import { SceneItem, SessionHead } from "@/entities/rule";
import { FoldedBlock } from "@/shared/ui/folded-block";
import { NoValue } from "@/shared/ui/no-value";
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

export const SceneCard = ({
  block,
  after,
  isOpenAtFirst,
  parts,
}: SceneSample) => {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <SessionHead
        name="12-29 12:58"
        place="sample-repo · feature/list"
        blockCount="차단 1회"
      />
      <SceneItem
        block={block}
        after={after}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
      >
        {parts.map((part) => (
          <ScenePart key={part.label} part={part} />
        ))}
        <Fact name="최종 결과">
          <NoValue>미상</NoValue>
        </Fact>
        <Fact name="같이 막힌 호출">1 · 이 호출 포함</Fact>
        <Fact name="같이 낸 호출">0 · 이 규칙에 막히지 않음</Fact>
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

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex items-baseline gap-2">
    <span className="w-22 shrink-0 text-label text-ink-mute">{name}</span>
    <span className="min-w-0 wrap-anywhere">{children}</span>
  </div>
);
